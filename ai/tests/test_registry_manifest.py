"""Проверки манифеста модели: обратимость сериализации и валидация полей."""

from pathlib import Path

from registry.manifest import ModelManifest, load_manifest, save_manifest
from registry.validation import validate_manifest_data

VALID_DATA = {
    "name": "furniture-detector",
    "task": "detection",
    "version": "0.1.0",
    "sha256": "a" * 64,
    "source": "pretrained checkpoint",
    "license": "proprietary-example",
    "input_schema": "rgb-image/v1",
    "output_schema": "detections/v1",
}


def test_manifest_roundtrip(tmp_path: Path) -> None:
    """Сохранённый манифест читается без потери данных."""
    manifest = ModelManifest(**VALID_DATA)
    destination = tmp_path / "catalog" / "manifest.json"

    save_manifest(manifest, destination)

    assert load_manifest(destination) == manifest


def test_valid_manifest_has_no_errors() -> None:
    """Корректный манифест проходит валидацию."""
    assert validate_manifest_data(VALID_DATA) == []


def test_invalid_version_is_rejected() -> None:
    """Версия должна быть семантической."""
    invalid = dict(VALID_DATA, version="latest")
    assert any("версия" in error for error in validate_manifest_data(invalid))


def test_missing_required_field_is_rejected() -> None:
    """Обязательные поля не могут отсутствовать."""
    invalid = {key: value for key, value in VALID_DATA.items() if key != "sha256"}
    assert any("sha256" in error for error in validate_manifest_data(invalid))


def test_placeholder_sha256_is_rejected() -> None:
    """Манифест с заглушкой вместо контрольной суммы не публикуется."""
    invalid = dict(VALID_DATA, sha256="0" * 64)
    assert any("заглушкой" in error for error in validate_manifest_data(invalid))
