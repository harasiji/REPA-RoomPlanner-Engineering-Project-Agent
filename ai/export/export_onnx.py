"""Экспорт модели в ONNX. [ПЛАНИРУЕТСЯ]."""


def export_to_onnx(model: object, output_path: str, opset: int = 17) -> str:
    """Экспортировать модель; артефакт попадает в `models/`, а не в код веб-приложения."""
    raise NotImplementedError("Экспорт ONNX не реализован на этапе инициализации.")
