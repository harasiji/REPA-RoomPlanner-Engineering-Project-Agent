"""Валидация манифеста модели перед публикацией артефакта.

[РЕАЛИЗОВАНО] проверка обязательных полей, семантической версии и формата SHA-256,
а также отклонение заглушки из нулей: манифест с такой контрольной суммой не может
быть опубликован, пока не будет экспортирован настоящий ONNX-артефакт.
"""

from __future__ import annotations

import re

_VERSION = re.compile(r"^\d+\.\d+\.\d+$")
_SHA256 = re.compile(r"^[0-9a-f]{64}$")
_PLACEHOLDER_SHA256 = "0" * 64

REQUIRED_FIELDS = (
    "name",
    "task",
    "version",
    "sha256",
    "source",
    "license",
    "input_schema",
    "output_schema",
)


def validate_manifest_data(data: dict) -> list[str]:
    """Вернуть список ошибок; пустой список означает корректный манифест."""
    errors: list[str] = []

    for field in REQUIRED_FIELDS:
        if field not in data or not isinstance(data[field], str) or not data[field].strip():
            errors.append(f"поле '{field}' обязательно и должно быть непустой строкой")

    if "version" in data and isinstance(data["version"], str):
        if not _VERSION.match(data["version"]):
            errors.append("версия должна иметь формат X.Y.Z")

    if "sha256" in data and isinstance(data["sha256"], str):
        if not _SHA256.match(data["sha256"]):
            errors.append("sha256 должен содержать 64 шестнадцатеричных символа в нижнем регистре")
        elif data["sha256"] == _PLACEHOLDER_SHA256:
            errors.append("sha256 является заглушкой: замените её после экспорта ONNX")

    return errors
