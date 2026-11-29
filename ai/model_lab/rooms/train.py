"""Обучение и экспорт регрессора размеров комнаты по одному фото.

Вход: RGB-кадр 128×128 и относительная карта обратной глубины 128×128 из
Depth Anything V2 (в обучающей выборке — из калиброванной глубины ARKitScenes,
нормированной так же, как в браузере). Цель: реальные ширина, глубина и высота
комнаты в мм, полученные из облака точек RGB-D-скана.

Разбиение train/val делается по visit_id, поэтому кадры одной комнаты не
попадают одновременно в обучение и проверку. Результат — гипотеза до
подтверждения пользователем: по обычному фото без калибровки абсолютный масштаб
восстановить нельзя.

Веса в Git не коммитятся; в репозиторий пишется только отчёт с метриками.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

import numpy as np
import torch
from PIL import Image
from torch import nn

DIMENSIONS = ("widthMm", "depthMm", "heightMm")
SCALE = 1000.0


class RoomNet(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.features = nn.Sequential(
            self._block(4, 32),
            self._block(32, 64),
            self._block(64, 128),
        )
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(128, 128),
            nn.ReLU(inplace=True),
            nn.Dropout(0.2),
            nn.Linear(128, 3),
        )

    @staticmethod
    def _block(channels_in: int, channels_out: int) -> nn.Sequential:
        return nn.Sequential(
            nn.Conv2d(channels_in, channels_out, 3, padding=1, bias=False),
            nn.BatchNorm2d(channels_out),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
        )

    def forward(self, image: torch.Tensor, depth: torch.Tensor) -> torch.Tensor:
        return self.head(self.features(torch.cat([image, depth], dim=1)))


class OnnxRoomNet(nn.Module):
    """Возвращает миллиметры; экспонента и масштаб входят в граф ONNX."""

    def __init__(self, model: RoomNet) -> None:
        super().__init__()
        self.model = model

    def forward(self, image: torch.Tensor, depth: torch.Tensor) -> torch.Tensor:
        return torch.exp(self.model(image, depth)) * SCALE


class RoomDataset(torch.utils.data.Dataset):
    def __init__(self, records: list[dict[str, Any]], root: Path, augment: bool) -> None:
        self.records = records
        self.root = root
        self.augment = augment

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        record = self.records[index]
        image = np.asarray(Image.open(self.root / record["image"]).convert("RGB"), dtype=np.float32) / 255.0
        depth = np.asarray(Image.open(self.root / record["depth"]).convert("L"), dtype=np.float32) / 255.0
        if self.augment:
            if random.random() < 0.5:
                image = np.fliplr(image).copy()
                depth = np.fliplr(depth).copy()
            factor = random.uniform(0.85, 1.15)
            image = np.clip(image * factor, 0, 1)
        target = np.asarray([math_log(record[key]) for key in DIMENSIONS], dtype=np.float32)
        return (
            torch.from_numpy(np.ascontiguousarray(image.transpose(2, 0, 1))),
            torch.from_numpy(np.ascontiguousarray(depth[None, :, :])),
            torch.from_numpy(target),
        )


def math_log(value: float) -> float:
    return float(np.log(max(float(value), 1.0) / SCALE))


def load_records(path: Path, root: Path, limit: int | None = None) -> dict[str, list[dict[str, Any]]]:
    groups: dict[str, list[dict[str, Any]]] = {"train": [], "val": []}
    with path.open(encoding="utf-8") as source:
        for line in source:
            record = json.loads(line)
            if not (root / record["image"]).is_file() or not (root / record["depth"]).is_file():
                continue
            groups.setdefault(record["split"], []).append(record)
    if limit is not None:
        groups["train"] = groups["train"][:limit]
        groups["val"] = groups["val"][:limit]
    return groups


def evaluate(model: nn.Module, records: list[dict[str, Any]], root: Path) -> dict[str, Any]:
    dataset = RoomDataset(records, root, augment=False)
    loader = torch.utils.data.DataLoader(dataset, batch_size=64, shuffle=False)
    model.eval()
    errors: list[np.ndarray] = []
    relatives: list[np.ndarray] = []
    with torch.no_grad():
        for image, depth, target in loader:
            predicted = torch.exp(model(image, depth)) * SCALE
            actual = torch.exp(target) * SCALE
            errors.extend((predicted - actual).abs().numpy())
            relatives.extend(((predicted - actual).abs() / actual * 100).numpy())
    matrix = np.asarray(errors)
    relative_matrix = np.asarray(relatives)
    return {
        "maeMm": round(float(matrix.mean()), 1),
        "medianMm": round(float(np.median(matrix)), 1),
        "medianRelativePct": round(float(np.median(relative_matrix)), 1),
        "perDimensionMaeMm": {
            name: round(float(matrix[:, index].mean()), 1) for index, name in enumerate(DIMENSIONS)
        },
        "frames": len(matrix),
    }


def train(args: argparse.Namespace) -> dict[str, Any]:
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    groups = load_records(args.records, args.data_root, args.limit)
    if not groups["train"] or not groups["val"]:
        raise SystemExit("Нет кадров комнат: сначала запустите подготовку данных")
    print(f"Кадры: train={len(groups['train'])}, val={len(groups['val'])}", flush=True)

    medians = [float(np.median([record[key] for record in groups["train"]])) for key in DIMENSIONS]
    baseline_predictions = np.tile(np.asarray(medians), (len(groups["val"]), 1))
    baseline_actual = np.asarray([[record[key] for key in DIMENSIONS] for record in groups["val"]])
    baseline_mae = round(float(np.abs(baseline_predictions - baseline_actual).mean()), 1)

    dataset = RoomDataset(groups["train"], args.data_root, augment=True)
    loader = torch.utils.data.DataLoader(dataset, batch_size=args.batch_size, shuffle=True, num_workers=0)
    model = RoomNet()
    optimizer = torch.optim.Adam(model.parameters(), lr=args.learning_rate)
    objective = nn.MSELoss()
    best_mae = float("inf")
    best_state: dict[str, Any] | None = None
    history: list[dict[str, Any]] = []
    for epoch in range(1, args.epochs + 1):
        model.train()
        losses: list[float] = []
        for image, depth, target in loader:
            optimizer.zero_grad()
            loss = objective(model(image, depth), target)
            loss.backward()
            optimizer.step()
            losses.append(loss.item())
        metrics = evaluate(model, groups["val"], args.data_root)
        metrics["epoch"] = epoch
        metrics["loss"] = round(float(np.mean(losses)), 4)
        history.append(metrics)
        print(f"эпоха {epoch}: {metrics}", flush=True)
        if metrics["maeMm"] < best_mae:
            best_mae = metrics["maeMm"]
            best_state = {key: value.detach().clone() for key, value in model.state_dict().items()}
    if best_state is not None:
        model.load_state_dict(best_state)
    final = evaluate(model, groups["val"], args.data_root)
    report = {
        "source": "ARKitScenes 3DOD, облако точек RGB-D",
        "license": "https://github.com/apple/ARKitScenes/blob/main/LICENSE",
        "split": "по visit_id, без утечки кадров одной комнаты",
        "target": "реальные размеры комнаты в мм",
        "baselineMedianMaeMm": baseline_mae,
        "baselineMediansMm": {name: int(round(value)) for name, value in zip(DIMENSIONS, medians)},
        "best": final,
        "history": history,
        "caveat": "по одному фото результат является гипотезой до подтверждения пользователем",
    }
    args.metrics.parent.mkdir(parents=True, exist_ok=True)
    args.metrics.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    wrapper = OnnxRoomNet(model).eval()
    dummy_image = torch.zeros(1, 3, 128, 128)
    dummy_depth = torch.zeros(1, 1, 128, 128)
    try:
        torch.onnx.export(
            wrapper,
            (dummy_image, dummy_depth),
            str(args.output),
            input_names=["image", "depth"],
            output_names=["dimensionsMm"],
            opset_version=13,
            dynamo=False,
        )
    except TypeError:
        torch.onnx.export(
            wrapper,
            (dummy_image, dummy_depth),
            str(args.output),
            input_names=["image", "depth"],
            output_names=["dimensionsMm"],
            opset_version=13,
        )
    print(f"Метрики: {args.metrics}\nONNX: {args.output}", flush=True)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    root = Path(__file__).resolve().parents[2]
    parser.add_argument("--records", type=Path, default=root / "datasets" / "arkit_rooms" / "records.jsonl")
    parser.add_argument("--data-root", type=Path, default=root / "datasets" / ".cache" / "arkit_scenes")
    parser.add_argument("--output", type=Path, default=root / "artifacts" / "room_size.onnx")
    parser.add_argument("--metrics", type=Path, default=root / "experiments" / "room_metrics.json")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--learning-rate", type=float, default=1e-3)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--seed", type=int, default=42)
    train(parser.parse_args())


if __name__ == "__main__":
    main()
