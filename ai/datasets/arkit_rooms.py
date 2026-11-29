"""Подготовка выборки ARKitScenes для оценки размеров комнаты по фото.

Источник: Apple ARKitScenes (https://github.com/apple/ARKitScenes).
Лицензия: Apple Dataset License (https://github.com/apple/ARKitScenes/blob/main/LICENSE).

Скрипт не скачивает данные: используется локальный кэш, подготовленный
``datasets.arkit_scenes``. Из RGB-D-сканов извлекаются реальные габариты комнаты
(robust-процентили облака точек в метрах) и собираются кадры с относительной
картой обратной глубины. Относительная глубина соответствует тому, что выдаёт
Depth Anything V2 в браузере; абсолютный масштаб модель должна выучить по
реальным размерам из скана.

Сырые снимки и карты глубины остаются в локальном кэше, в Git пишется только
manifest ``ai/datasets/arkit_rooms/records.jsonl``.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from .arkit_scenes import LICENSE_URL, pose_from_traj_line, read_pincam, scan_list, split_for

INPUT_SIZE = 640
CROP_SIZE = 128
DEPTH_MIN_M = 0.3
DEPTH_MAX_M = 10.0


def load_poses(frames: Path) -> dict[str, np.ndarray]:
    poses: dict[str, np.ndarray] = {}
    with (frames / "lowres_wide.traj").open(encoding="utf-8") as source:
        for line in source:
            timestamp, pose = pose_from_traj_line(line)
            poses[f"{float(timestamp):.3f}"] = pose
    return poses


def depth_points(depth_mm: np.ndarray, intrinsics: np.ndarray, pose: np.ndarray) -> np.ndarray:
    """Подъём depth-кадра в мировые координаты (метры)."""
    height, width = depth_mm.shape
    rows, columns = np.mgrid[0:height:4, 0:width:4]
    depth = depth_mm[rows, columns].astype(np.float32) / 1000.0
    valid = (depth > DEPTH_MIN_M) & (depth < DEPTH_MAX_M)
    if not np.any(valid):
        return np.empty((0, 3), dtype=np.float32)
    y = rows[valid]
    x = columns[valid]
    z = depth[valid]
    camera = np.stack(
        [
            (x - intrinsics[0, 2]) * z / intrinsics[0, 0],
            (y - intrinsics[1, 2]) * z / intrinsics[1, 1],
            z,
        ],
        axis=1,
    )
    world = pose @ np.hstack([camera, np.ones((len(camera), 1))]).T
    return world[:3, :].T.astype(np.float32)


def room_dimensions_mm(frames: Path, frame_step: int) -> tuple[int, int, int] | None:
    """Ширина, глубина и высота комнаты из облака точек скана."""
    poses = load_poses(frames)
    points: list[np.ndarray] = []
    for depth_file in sorted((frames / "lowres_depth").glob("*.png"))[::frame_step]:
        frame_id = depth_file.stem.split("_", 1)[1]
        if len(frame_id) > 8:
            frame_id = f"{float(frame_id):.3f}"
        pose = poses.get(frame_id)
        intrinsics_file = frames / "lowres_wide_intrinsics" / f"{depth_file.stem.split('_')[0]}_{frame_id}.pincam"
        if pose is None or not intrinsics_file.is_file():
            continue
        depth = np.asarray(Image.open(depth_file), dtype=np.float32)
        points.append(depth_points(depth, read_pincam(intrinsics_file), pose))
    if not points:
        return None
    cloud = np.concatenate(points)
    if len(cloud) < 1000:
        return None
    low, high = np.percentile(cloud, [1, 99], axis=0)
    span = high - low
    horizontal = sorted((float(span[0]), float(span[1])), reverse=True)
    width_mm = int(round(horizontal[0] * 1000))
    depth_mm = int(round(horizontal[1] * 1000))
    height_mm = int(round(float(span[2]) * 1000))
    if not (2500 <= width_mm <= 12000 and 2500 <= depth_mm <= 12000):
        return None
    if not (2200 <= height_mm <= 3400):
        return None
    return width_mm, depth_mm, height_mm


def letterbox_depth(depth_mm: np.ndarray) -> np.ndarray:
    """Обратная глубина в квадрате INPUT_SIZE с чёрными полями, как в браузере."""
    inverse = np.zeros(depth_mm.shape, dtype=np.float32)
    valid = depth_mm > 0
    inverse[valid] = 1.0 / np.maximum(depth_mm[valid], DEPTH_MIN_M * 1000)
    source = Image.fromarray((np.clip(inverse / max(float(inverse.max()), 1e-6), 0, 1) * 65535).astype(np.uint16))
    canvas = Image.new("I;16", (INPUT_SIZE, INPUT_SIZE), 0)
    scale = min(INPUT_SIZE / source.width, INPUT_SIZE / source.height)
    resized = source.resize((max(1, round(source.width * scale)), max(1, round(source.height * scale))), Image.Resampling.BILINEAR)
    canvas.paste(resized, ((INPUT_SIZE - resized.width) // 2, (INPUT_SIZE - resized.height) // 2))
    return np.asarray(canvas, dtype=np.float32) / 65535.0


def normalized_relative_depth(depth_mm: np.ndarray) -> np.ndarray:
    """Карта 128×128, нормированная по 2/98 перцентилям — вход регрессора."""
    values = letterbox_depth(depth_mm)
    image = Image.fromarray((values * 255).astype(np.uint8)).resize(
        (CROP_SIZE, CROP_SIZE), Image.Resampling.BILINEAR
    )
    result = np.asarray(image, dtype=np.float32) / 255.0
    low, high = np.percentile(result, [2, 98])
    return np.clip((result - low) / max(float(high - low), 1e-6), 0.0, 1.0)


def letterbox_rgb(image: np.ndarray) -> np.ndarray:
    source = Image.fromarray(image)
    canvas = Image.new("RGB", (INPUT_SIZE, INPUT_SIZE), (114, 114, 114))
    scale = min(INPUT_SIZE / source.width, INPUT_SIZE / source.height)
    resized = source.resize((max(1, round(source.width * scale)), max(1, round(source.height * scale))), Image.Resampling.BILINEAR)
    canvas.paste(resized, ((INPUT_SIZE - resized.width) // 2, (INPUT_SIZE - resized.height) // 2))
    return np.asarray(canvas.resize((CROP_SIZE, CROP_SIZE), Image.Resampling.BILINEAR))


def prepare(cache: Path, output: Path, max_scans: int, frame_step: int, max_frames_per_scan: int) -> int:
    scans = scan_list(cache, max_scans)
    records: list[dict[str, Any]] = []
    room_dir = cache / "rooms"
    room_dir.mkdir(parents=True, exist_ok=True)
    for scan in scans:
        scan_id = scan["video_id"]
        frames = cache / "scans" / scan_id / "frames"
        if not (frames / "lowres_wide.traj").is_file():
            continue
        dimensions = room_dimensions_mm(frames, frame_step)
        if dimensions is None:
            print(f"ARKitScenes: скан {scan_id} — размеры комнаты вне диапазона, пропуск", flush=True)
            continue
        width_mm, depth_mm, height_mm = dimensions
        print(f"ARKitScenes: скан {scan_id} — {width_mm}×{depth_mm}×{height_mm} мм", flush=True)
        poses = load_poses(frames)
        group = scan["visit_id"] if scan["visit_id"] != "NA" else scan_id
        split = split_for(group)
        scan_dir = room_dir / scan_id
        scan_dir.mkdir(parents=True, exist_ok=True)
        saved = 0
        for depth_file in sorted((frames / "lowres_depth").glob("*.png"))[::frame_step]:
            if saved >= max_frames_per_scan:
                break
            frame_id = depth_file.stem.split("_", 1)[1]
            if len(frame_id) > 8:
                frame_id = f"{float(frame_id):.3f}"
            pose = poses.get(frame_id)
            intrinsics_file = frames / "lowres_wide_intrinsics" / f"{scan_id}_{frame_id}.pincam"
            rgb_file = frames / "lowres_wide" / depth_file.name
            if pose is None or not intrinsics_file.is_file() or not rgb_file.is_file():
                continue
            image_path = scan_dir / f"{frame_id}.png"
            depth_path = scan_dir / f"{frame_id}_depth.png"
            if not image_path.is_file():
                rgb = np.asarray(Image.open(rgb_file).convert("RGB"))
                Image.fromarray(letterbox_rgb(rgb)).save(image_path)
            if not depth_path.is_file():
                depth = np.asarray(Image.open(depth_file), dtype=np.float32)
                relative = normalized_relative_depth(depth)
                Image.fromarray((relative * 255).astype(np.uint8)).save(depth_path)
            records.append(
                {
                    "id": f"{scan_id}_{frame_id}",
                    "scanId": scan_id,
                    "groupId": group,
                    "frameId": frame_id,
                    "image": str(image_path.relative_to(cache)),
                    "depth": str(depth_path.relative_to(cache)),
                    "widthMm": width_mm,
                    "depthMm": depth_mm,
                    "heightMm": height_mm,
                    "split": split,
                    "sourceUrl": f"https://docs-assets.developer.apple.com/ml-research/datasets/arkitscenes/v1/threedod/Training/{scan_id}.zip",
                    "license": LICENSE_URL,
                }
            )
            saved += 1
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8") as destination:
        for record in records:
            destination.write(json.dumps(record, ensure_ascii=False) + "\n")
    print(f"Готово: {len(records)} кадров комнат → {output}", flush=True)
    return len(records)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, required=True, help="Локальный кэш ARKitScenes")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).with_name("records.jsonl"),
        help="Manifest с реальными размерами комнат",
    )
    parser.add_argument("--max-scans", type=int, default=20)
    parser.add_argument("--frame-step", type=int, default=8)
    parser.add_argument("--max-frames-per-scan", type=int, default=40)
    args = parser.parse_args()
    prepare(args.cache_dir, args.output, args.max_scans, args.frame_step, args.max_frames_per_scan)


if __name__ == "__main__":
    main()
