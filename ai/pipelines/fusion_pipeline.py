"""Пайплайн объединения результатов детекции, сегментации и глубины.

[ПРЕДЛОЖЕНО] порядок объединения и правила разрешения конфликтов требуют
экспериментальной проверки; на этапе инициализации реализация отсутствует.
"""

from fusion.merge import fuse_results


def run_fusion(detections: object, segments: object, depth: object) -> object:
    """Объединить результаты нескольких моделей в один кандидат распознавания."""
    return fuse_results(detections=detections, segments=segments, depth=depth)
