"""Манифест модели и его сериализация.

[РЕАЛИЗОВАНО] минимальная структура метаданных для контроля версий и происхождения
модели. [ПЛАНИРУЕТСЯ] привязка к артефакту ONNX и подпись манифеста.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class ModelManifest:
    """Описание одной версии модели.

    ``sha256`` — контрольная сумма файла ONNX; пустое значение недопустимо для
    модели, подготовленной к использованию. ``calibrated`` и ``validation_status``
    отражают обязательную проверку: результат ML не является измерением без калибровки.
    """

    name: str
    task: str
    version: str
    sha256: str
    source: str
    license: str
    input_schema: str
    output_schema: str
    calibrated: bool = False
    validation_status: str = "not_validated"
    notes: str = ""

    def to_dict(self) -> dict[str, Any]:
        """Вернуть манифест в виде JSON-совместимого словаря."""
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> ModelManifest:
        """Собрать манифест из словаря, не выполняя бизнес-преобразований."""
        return cls(**data)


def load_manifest(path: str | Path) -> ModelManifest:
    """Загрузить манифест из JSON-файла."""
    with Path(path).open(encoding="utf-8") as stream:
        return ModelManifest.from_dict(json.load(stream))


def save_manifest(manifest: ModelManifest, path: str | Path) -> None:
    """Сохранить манифест в JSON-файл, создав каталог при необходимости."""
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("w", encoding="utf-8") as stream:
        json.dump(manifest.to_dict(), stream, ensure_ascii=False, indent=2, sort_keys=True)
        stream.write("\n")
