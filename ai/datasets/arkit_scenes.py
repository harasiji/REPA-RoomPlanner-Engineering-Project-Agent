"""Подготовка данных ARKitScenes 3DOD для оценки и обучения оценки габаритов.

Источник: Apple ARKitScenes (https://github.com/apple/ARKitScenes).
Лицензия данных: Apple Dataset License, коммерческое использование разрешено
при < 700 млн MAU (см. LICENSE в репозитории датасета). Снимки реальных комнат,
глубина в миллиметрах, ориентированные 3D-боксы мебели в метрах.

Скрипт не обучает модель: он скачивает выбранные сканы, проецирует 3D-боксы в кадр
и сохраняет снимки мебели с реальными габаритами. Кэш и crops не попадают в Git.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import os
import time
import urllib.request
import zipfile
import zlib
from pathlib import Path
from typing import Any, Iterable

import numpy as np

BASE_URL = "https://docs-assets.developer.apple.com/ml-research/datasets/arkitscenes/v1"
SPLIT_URL = (
    "https://raw.githubusercontent.com/apple/ARKitScenes/main/threedod/3dod_train_val_splits.csv"
)
LICENSE_URL = "https://github.com/apple/ARKitScenes/blob/main/LICENSE"

# Категории 3DOD (utils/taxonomy.py); оставляем только мебель.
FURNITURE_LABELS = {
    "sofa",
    "chair",
    "stool",
    "table",
    "bed",
    "cabinet",
    "shelf",
    "tv_monitor",
}

# Названия категорий приложения — только для читаемости manifest, модель предсказывает ширину.
CATEGORY_RU = {
    "sofa": "диван",
    "chair": "стул",
    "stool": "табурет",
    "table": "стол",
    "bed": "кровать",
    "cabinet": "шкаф",
    "shelf": "стеллаж",
    "tv_monitor": "телевизор",
}


def rodrigues(angle_axis: Iterable[float]) -> np.ndarray:
    """Матрица поворота из axis-angle (без OpenCV)."""
    vector = np.asarray(list(angle_axis), dtype=float)
    angle = float(np.linalg.norm(vector))
    if angle < 1e-12:
        return np.eye(3)
    axis = vector / angle
    x, y, z = axis
    skew = np.array([[0.0, -z, y], [z, 0.0, -x], [-y, x, 0.0]])
    return np.eye(3) + math.sin(angle) * skew + (1.0 - math.cos(angle)) * (skew @ skew)


def pose_from_traj_line(line: str) -> tuple[str, np.ndarray]:
    """Строка `.traj` → (timestamp, матрица камера → мир)."""
    parts = line.split()
    if len(parts) != 7:
        raise ValueError(f"Ожидалось 7 полей в строке traj, получено {len(parts)}")
    timestamp = parts[0]
    rotation = rodrigues(parts[1:4])
    translation = np.asarray([float(value) for value in parts[4:7]])
    world_to_camera = np.eye(4)
    world_to_camera[:3, :3] = rotation
    world_to_camera[:3, 3] = translation
    return timestamp, np.linalg.inv(world_to_camera)


def box_corners(obb: dict[str, Any]) -> np.ndarray:
    """8 углов ориентированного бокса в метрах (мировые координаты)."""
    axes = np.asarray(obb["axesLengths"], dtype=float)
    size = axes / 2.0
    center = np.asarray(obb["centroid"], dtype=float)
    rotation = np.asarray(obb["normalizedAxes"], dtype=float).reshape(3, 3)
    x_corner = [size[0], size[0], -size[0], -size[0], size[0], size[0], -size[0], -size[0]]
    y_corner = [size[1], -size[1], -size[1], size[1], size[1], -size[1], -size[1], size[1]]
    z_corner = [size[2], size[2], size[2], size[2], -size[2], -size[2], -size[2], -size[2]]
    local = np.vstack([x_corner, y_corner, z_corner])
    return (rotation.T @ local + center.reshape(3, 1)).T


def project_corners(corners: np.ndarray, pose: np.ndarray, intrinsics: np.ndarray) -> np.ndarray:
    """Проецирует углы бокса в пиксели; для точек за камерой возвращает NaN."""
    camera_from_world = np.linalg.inv(pose)
    homogeneous = np.hstack([corners, np.ones((len(corners), 1))])
    camera = (camera_from_world @ homogeneous.T).T
    z = camera[:, 2]
    with np.errstate(divide="ignore", invalid="ignore"):
        u = intrinsics[0, 0] * camera[:, 0] / z + intrinsics[0, 2]
        v = intrinsics[1, 1] * camera[:, 1] / z + intrinsics[1, 2]
    projected = np.column_stack([u, v])
    projected[z <= 0.1] = np.nan
    return projected


def real_dimensions_mm(obb: dict[str, Any]) -> tuple[int, int, int]:
    """Ширина, глубина и высота в мм; в ARKitScenes ось Z — вертикальная."""
    axes = np.asarray(obb["axesLengths"], dtype=float)
    horizontal = sorted(axes[:2], reverse=True)
    return (
        int(round(horizontal[0] * 1000)),
        int(round(horizontal[1] * 1000)),
        int(round(axes[2] * 1000)),
    )


def split_for(identifier: str) -> str:
    """Детерминированное разбиение по комнате/визиту, без утечки кадров."""
    return "val" if zlib.crc32(identifier.encode("utf-8")) % 5 == 0 else "train"


def download(url: str, destination: Path) -> None:
    if destination.is_file() and destination.stat().st_size > 0:
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp = destination.with_suffix(destination.suffix + ".tmp")
    request = urllib.request.Request(url, headers={"User-Agent": "REPA-dataset-prep/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response, temp.open("wb") as output:
        while chunk := response.read(1024 * 1024):
            output.write(chunk)
    temp.replace(destination)


def scan_list(cache: Path, max_scans: int) -> list[dict[str, str]]:
    metadata = cache / "3dod_train_val_splits.csv"
    download(SPLIT_URL, metadata)
    with metadata.open(newline="", encoding="utf-8") as source:
        rows = [row for row in csv.DictReader(source) if row["fold"] == "Training"]
    return rows[:max_scans]


def extract_scan(archive: Path, target: Path) -> None:
    if (target / "annotation.json").is_file() and (target / "frames" / "lowres_depth").is_dir():
        return
    target.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as bundle:
        for name in bundle.namelist():
            if name.endswith("_3dod_annotation.json"):
                bundle.extract(name, target)
                (target / "annotation.json").write_bytes((target / name).read_bytes())
            elif "_frames/lowres_" in name and name.endswith((".png", ".pincam", ".traj")):
                relative = name.split("_frames/", 1)[1]
                destination = target / "frames" / relative
                destination.parent.mkdir(parents=True, exist_ok=True)
                with bundle.open(name) as source, destination.open("wb") as output:
                    while chunk := source.read(1024 * 1024):
                        output.write(chunk)


def read_pincam(path: Path) -> np.ndarray:
    width, height, fx, fy, cx, cy = (float(value) for value in path.read_text().split())
    return np.array([[fx, 0.0, cx], [0.0, fy, cy], [0.0, 0.0, 1.0]])


def nearest_pose(poses: dict[str, np.ndarray], frame_id: str) -> np.ndarray | None:
    timestamp = float(frame_id)
    if frame_id in poses:
        return poses[frame_id]
    candidates = [(abs(float(key) - timestamp), value) for key, value in poses.items()]
    if not candidates:
        return None
    distance, pose = min(candidates, key=lambda pair: pair[0])
    return pose if distance < 0.01 else None


def load_boxes(annotation: Path) -> list[dict[str, Any]]:
    document = json.loads(annotation.read_text(encoding="utf-8"))
    if document.get("skipped"):
        return []
    boxes = []
    for item in document.get("data", []):
        label = str(item.get("label", "")).lower()
        if label not in FURNITURE_LABELS:
            continue
        obb = item.get("segments", {}).get("obbAligned")
        if not obb or len(obb.get("axesLengths", [])) != 3:
            continue
        boxes.append({"label": label, "obb": obb, "uid": item.get("uid", "")})
    return boxes


def crop_image(image: np.ndarray, bbox: list[float], size: int) -> np.ndarray:
    from PIL import Image

    x1, y1, x2, y2 = bbox
    pad_x = (x2 - x1) * 0.12
    pad_y = (y2 - y1) * 0.12
    x1 = max(0, int(x1 - pad_x))
    y1 = max(0, int(y1 - pad_y))
    x2 = min(image.shape[1], int(x2 + pad_x))
    y2 = min(image.shape[0], int(y2 + pad_y))
    crop = Image.fromarray(image[y1:y2, x1:x2]).resize((size, size), Image.Resampling.BILINEAR)
    return np.asarray(crop)


def prepare(
    cache: Path,
    output: Path,
    crops: Path,
    max_scans: int,
    frame_step: int,
    min_box_px: int,
    crop_size: int,
) -> int:
    from PIL import Image

    scans = scan_list(cache, max_scans)
    records: list[dict[str, Any]] = []
    for scan in scans:
        scan_id = scan["video_id"]
        print(f"ARKitScenes: скан {scan_id}", flush=True)
        archive = cache / "zips" / f"{scan_id}.zip"
        download(f"{BASE_URL}/threedod/Training/{scan_id}.zip", archive)
        target = cache / "scans" / scan_id
        extract_scan(archive, target)
        frames = target / "frames"
        annotation = target / "annotation.json"
        boxes = load_boxes(annotation)
        poses = {}
        with (frames / "lowres_wide.traj").open(encoding="utf-8") as source:
            for line in source:
                timestamp, pose = pose_from_traj_line(line)
                poses[f"{float(timestamp):.3f}"] = pose
        depth_files = sorted((frames / "lowres_depth").glob("*.png"))[::frame_step]
        scan_crops = crops / scan_id
        scan_crops.mkdir(parents=True, exist_ok=True)
        group = scan["visit_id"] if scan["visit_id"] != "NA" else scan_id
        for depth_file in depth_files:
            frame_id = depth_file.stem.split("_", 1)[1]
            if len(frame_id) > 8:
                frame_id = f"{float(frame_id):.3f}"
            pose = nearest_pose(poses, frame_id)
            intrinsics_file = frames / "lowres_wide_intrinsics" / f"{scan_id}_{frame_id}.pincam"
            if pose is None or not intrinsics_file.is_file():
                continue
            intrinsics = read_pincam(intrinsics_file)
            rgb = np.asarray(Image.open(frames / "lowres_wide" / depth_file.name).convert("RGB"))
            depth = np.asarray(Image.open(depth_file))
            for index, box in enumerate(boxes):
                projected = project_corners(box_corners(box["obb"]), pose, intrinsics)
                if np.isnan(projected).any():
                    continue
                x1, y1 = projected.min(axis=0)
                x2, y2 = projected.max(axis=0)
                if (
                    x2 - x1 < min_box_px
                    or y2 - y1 < min_box_px
                    or x1 < 0
                    or y1 < 0
                    or x2 > rgb.shape[1]
                    or y2 > rgb.shape[0]
                ):
                    continue
                width_mm, depth_mm, height_mm = real_dimensions_mm(box["obb"])
                if not (300 <= width_mm <= 4000 and 200 <= height_mm <= 2500):
                    continue
                ix1, iy1, ix2, iy2 = (int(round(value)) for value in (x1, y1, x2, y2))
                sample = depth[iy1:iy2, ix1:ix2]
                valid = sample[sample > 0]
                if valid.size == 0:
                    continue
                median_depth = float(np.median(valid))
                if not (300 <= median_depth <= 10000):
                    continue
                # Проекция считается совпавшей, только если глубина в рамке близка
                # к глубине центра 3D-бокса: это отсекает попадание в другой предмет.
                centroid = np.asarray(box["obb"]["centroid"], dtype=float)
                camera_depth_mm = float((np.linalg.inv(pose) @ np.append(centroid, 1.0))[2] * 1000)
                if camera_depth_mm <= 0 or abs(median_depth - camera_depth_mm) / camera_depth_mm > 0.3:
                    continue
                crop_path = scan_crops / f"{frame_id}_{index}.png"
                if not crop_path.is_file():
                    Image.fromarray(crop_image(rgb, [x1, y1, x2, y2], crop_size)).save(crop_path)
                records.append(
                    {
                        "id": f"{scan_id}_{frame_id}_{index}",
                        "scanId": scan_id,
                        "groupId": group,
                        "frameId": frame_id,
                        "label": box["label"],
                        "categoryRu": CATEGORY_RU.get(box["label"], box["label"]),
                        "crop": str(crop_path.relative_to(crops.parent)),
                        "bboxPx": [round(value, 2) for value in (x1, y1, x2, y2)],
                        "widthMm": width_mm,
                        "depthMm": depth_mm,
                        "heightMm": height_mm,
                        "medianDepthMm": int(round(median_depth)),
                        "centroidDepthMm": int(round(camera_depth_mm)),
                        "intrinsics": [
                            float(value)
                            for value in (intrinsics[0, 0], intrinsics[1, 1], intrinsics[0, 2], intrinsics[1, 2])
                        ],
                        "split": split_for(str(group)),
                        "sourceUrl": f"{BASE_URL}/threedod/Training/{scan_id}.zip",
                        "license": LICENSE_URL,
                    }
                )
        time.sleep(0.2)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8") as destination:
        for record in records:
            destination.write(json.dumps(record, ensure_ascii=False) + "\n")
    print(f"Готово: {len(records)} кадров мебели → {output}", flush=True)
    return len(records)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    root = Path(__file__).resolve().parents[1]
    parser.add_argument("--cache-dir", type=Path, default=root / "datasets" / ".cache" / "arkit_scenes")
    parser.add_argument("--output", type=Path, default=root / "datasets" / "arkit_scenes" / "records.jsonl")
    parser.add_argument("--crops-dir", type=Path, default=root / "datasets" / ".cache" / "arkit_scenes" / "crops")
    parser.add_argument("--max-scans", type=int, default=12)
    parser.add_argument("--frame-step", type=int, default=5)
    parser.add_argument("--min-box-px", type=int, default=24)
    parser.add_argument("--crop-size", type=int, default=96)
    args = parser.parse_args()
    prepare(
        cache=args.cache_dir,
        output=args.output,
        crops=args.crops_dir,
        max_scans=args.max_scans,
        frame_step=args.frame_step,
        min_box_px=args.min_box_px,
        crop_size=args.crop_size,
    )


if __name__ == "__main__":
    main()
