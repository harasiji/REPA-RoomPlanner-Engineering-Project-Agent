"""Обучение и экспорт компактного регрессора ширины мебели.

Вход: RGB-снимок предмета из ARKitScenes и логарифм отношения сторон рамки.
Цель: реальная ширина в метрах из 3D-бокса (ось Z — высота, max(X, Y) — ширина).
Разбиение train/val делается по комнате (visit_id), поэтому кадры одной комнаты
не попадают одновременно в обучение и проверку.

Веса и кэш снимков в Git не коммитятся; в репозиторий пишутся только метрики.
"""

from __future__ import annotations

import argparse
import json
import math
import random
from pathlib import Path
from typing import Any

import numpy as np
import torch
from PIL import Image
from torch import nn

from datasets.arkit_scenes import CATEGORY_RU

LOG_WIDTH_SCALE = 1000.0


class WidthNet(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.features = nn.Sequential(
            self._block(3, 32),
            self._block(32, 64),
            self._block(64, 128),
        )
        self.head = nn.Sequential(
            nn.Flatten(),
            nn.Linear(128 * 12 * 12 + 1, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(0.2),
            nn.Linear(256, 1),
        )

    @staticmethod
    def _block(channels_in: int, channels_out: int) -> nn.Sequential:
        return nn.Sequential(
            nn.Conv2d(channels_in, channels_out, 3, padding=1, bias=False),
            nn.BatchNorm2d(channels_out),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
        )

    def forward(self, image: torch.Tensor, aspect: torch.Tensor) -> torch.Tensor:
        features = self.features(image)
        features = features.flatten(1)
        return self.head(torch.cat([features, aspect.unsqueeze(1)], dim=1)).squeeze(1)


class FurnitureWidthDataset(torch.utils.data.Dataset):
    def __init__(self, records: list[dict[str, Any]], root: Path, augment: bool) -> None:
        self.records = records
        self.root = root
        self.augment = augment

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        record = self.records[index]
        image = np.asarray(Image.open(self.root / record["crop"]).convert("RGB"), dtype=np.float32)
        if self.augment and random.random() < 0.5:
            image = np.fliplr(image).copy()
        if self.augment:
            image = np.clip(image * random.uniform(0.85, 1.15), 0, 255)
        tensor = torch.from_numpy(image / 255.0).permute(2, 0, 1)
        x1, y1, x2, y2 = record["bboxPx"]
        aspect = math.log(max(0.2, (x2 - x1) / max(1.0, y2 - y1)))
        target = math.log(record["widthMm"] / LOG_WIDTH_SCALE)
        return tensor, torch.tensor(aspect, dtype=torch.float32), torch.tensor(target, dtype=torch.float32)


def load_records(path: Path, root: Path, limit: int | None = None) -> dict[str, list[dict[str, Any]]]:
    groups: dict[str, list[dict[str, Any]]] = {"train": [], "val": []}
    with path.open(encoding="utf-8") as source:
        for line in source:
            record = json.loads(line)
            if not (root / record["crop"]).is_file():
                continue
            groups.setdefault(record["split"], []).append(record)
    if limit is not None:
        groups["train"] = groups["train"][:limit]
        groups["val"] = groups["val"][:limit]
    return groups


def evaluate(model: nn.Module, records: list[dict[str, Any]], root: Path, device: torch.device) -> dict[str, float]:
    dataset = FurnitureWidthDataset(records, root, augment=False)
    loader = torch.utils.data.DataLoader(dataset, batch_size=64, shuffle=False)
    model.eval()
    errors: list[float] = []
    relatives: list[float] = []
    with torch.no_grad():
        for image, aspect, target in loader:
            predicted = model(image.to(device), aspect.to(device)).cpu().exp() * LOG_WIDTH_SCALE
            actual = target.exp() * LOG_WIDTH_SCALE
            errors.extend((predicted - actual).abs().tolist())
            relatives.extend((((predicted - actual).abs() / actual) * 100).tolist())
    return {
        "maeMm": round(float(np.mean(errors)), 1),
        "medianMm": round(float(np.median(errors)), 1),
        "medianRelativePct": round(float(np.median(relatives)), 1),
        "frames": len(errors),
    }


def train(args: argparse.Namespace) -> dict[str, Any]:
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = torch.device("cpu")
    root = args.data_root
    groups = load_records(args.records, root, args.limit)
    if not groups["train"] or not groups["val"]:
        raise SystemExit("Нет обучающих или проверочных кадров: сначала запустите подготовку данных")
    print(f"Кадры: train={len(groups['train'])}, val={len(groups['val'])}", flush=True)

    baseline = float(np.median([record["widthMm"] for record in groups["train"]]))
    baseline_errors = [
        abs(record["widthMm"] - baseline) for record in groups["val"]
    ]
    baseline_mae = round(float(np.mean(baseline_errors)), 1)

    dataset = FurnitureWidthDataset(groups["train"], root, augment=True)
    loader = torch.utils.data.DataLoader(dataset, batch_size=args.batch_size, shuffle=True, num_workers=0)
    model = WidthNet().to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=args.learning_rate)
    objective = nn.MSELoss()
    best_mae = float("inf")
    best_state: dict[str, Any] | None = None
    history: list[dict[str, Any]] = []
    for epoch in range(1, args.epochs + 1):
        model.train()
        losses: list[float] = []
        for image, aspect, target in loader:
            optimizer.zero_grad()
            predicted = model(image.to(device), aspect.to(device))
            loss = objective(predicted, target.to(device))
            loss.backward()
            optimizer.step()
            losses.append(loss.item())
        metrics = evaluate(model, groups["val"], root, device)
        metrics["epoch"] = epoch
        metrics["loss"] = round(float(np.mean(losses)), 4)
        history.append(metrics)
        print(f"эпоха {epoch}: {metrics}", flush=True)
        if metrics["maeMm"] < best_mae:
            best_mae = metrics["maeMm"]
            best_state = {key: value.detach().clone() for key, value in model.state_dict().items()}
    if best_state is not None:
        model.load_state_dict(best_state)
    final = evaluate(model, groups["val"], root, device)
    report = {
        "source": "ARKitScenes 3DOD",
        "license": "https://github.com/apple/ARKitScenes/blob/main/LICENSE",
        "split": "по visit_id, без утечки кадров одной комнаты",
        "target": "реальная ширина предмета в мм из 3D-бокса",
        "baselineMedianMaeMm": baseline_mae,
        "best": final,
        "history": history,
        "categories": sorted(set(CATEGORY_RU.values())),
    }
    args.metrics.parent.mkdir(parents=True, exist_ok=True)
    args.metrics.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    dummy_image = torch.zeros(1, 3, 96, 96)
    dummy_aspect = torch.zeros(1)
    model.eval()
    try:
        torch.onnx.export(
            model,
            (dummy_image, dummy_aspect),
            str(args.output),
            input_names=["image", "aspect"],
            output_names=["logWidthMeters"],
            opset_version=13,
            dynamo=False,
        )
    except TypeError:
        torch.onnx.export(
            model,
            (dummy_image, dummy_aspect),
            str(args.output),
            input_names=["image", "aspect"],
            output_names=["logWidthMeters"],
            opset_version=13,
        )
    print(f"Метрики: {args.metrics}\nONNX: {args.output}", flush=True)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    root = Path(__file__).resolve().parents[2]
    parser.add_argument("--records", type=Path, default=root / "datasets" / "arkit_scenes" / "records.jsonl")
    parser.add_argument("--data-root", type=Path, default=root / "datasets" / ".cache" / "arkit_scenes")
    parser.add_argument("--output", type=Path, default=root / "artifacts" / "width_regressor.onnx")
    parser.add_argument("--metrics", type=Path, default=root / "experiments" / "width_metrics.json")
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--batch-size", type=int, default=64)
    parser.add_argument("--learning-rate", type=float, default=1e-3)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--seed", type=int, default=42)
    train(parser.parse_args())


if __name__ == "__main__":
    main()
