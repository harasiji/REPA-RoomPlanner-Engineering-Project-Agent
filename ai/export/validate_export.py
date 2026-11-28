"""Проверка корректности ONNX-экспорта. [ПЛАНИРУЕТСЯ]."""


def validate_onnx_export(onnx_path: str, reference_outputs: object) -> bool:
    """Сравнить вывод ONNX-модели с исходной моделью на контрольных входах."""
    raise NotImplementedError("Проверка экспорта не реализована на этапе инициализации.")
