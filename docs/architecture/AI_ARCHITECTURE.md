# Архитектура ML

> **[ПРИНЯТО]** Python — язык разработки моделей (PyTorch, Ultralytics YOLO, OpenCV,
> NumPy, Pandas, ONNX). Используются предварительно обученные модели. Экспорт — ONNX.
> Исполнение — ONNX Runtime из Rust на смартфоне. Python Runtime не обязателен в приложении.
>
> **[РЕАЛИЗОВАНО]** структура `ai/`, фиксированные зависимости, манифест модели и его
> валидация, явно помеченные заглушки пайплайнов.
>
> **[ПЛАНИРУЕТСЯ]** загрузка конкретных моделей, обучение не планируется на этом этапе.

## Два мира

```text
ML Lab (Python, только dev)             Mobile runtime (Rust)
─────────────────────────────           ─────────────────────────────
pretrained checkpoint                   ONNX-артефакт (models/catalog)
  → preprocessing                        → ml-runtime (ONNX Runtime)
  → оценка/калибровка                    → furniture-recognition
  → export_onnx                          → пользовательская проверка
  → validate_export                      → room-geometry (мм)
  → manifest + sha256
```

Обмен между мирами — файлы ONNX и JSON-манифесты, а не FFI в мобильном процессе.

## Возможности, которые должны быть предусмотрены (пока заглушки)

| Возможность | Модуль |
| --- | --- |
| загрузка pretrained-модели | `ai/model_lab/pretrained.py` |
| проверка модели | `ai/model_lab/pretrained.py`, `ai/registry/validation.py` |
| экспорт ONNX | `ai/export/export_onnx.py` |
| проверка корректности экспорта | `ai/export/validate_export.py` |
| измерение латентности и памяти | `ai/evaluation/latency.py`, `memory.py` |
| оценка качества | `ai/evaluation/accuracy.py` |
| метаданные и версии | `ai/registry/manifest.py`, `models/registry/` |
| объединение моделей | `ai/fusion/merge.py`, `ai/pipelines/fusion_pipeline.py` |

## Запреты этапа 0

- не скачивать большие модели автоматически;
- не запускать обучение нейросетей;
- не добавлять Python-код в мобильный runtime;
- не выдавать заглушки за работающие пайплайны.

Результаты моделей остаются гипотезами: калибровка и подтверждение пользователем обязательны,
прежде чем значение попадёт в геометрию комнаты. См. [ONNX_RUNTIME.md](../engineering/ONNX_RUNTIME.md).
