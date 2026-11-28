# Архитектура ML

> **[ПРИНЯТО]** Python — язык разработки моделей (PyTorch, Ultralytics YOLO, OpenCV,
> NumPy, Pandas, ONNX). Используются предварительно обученные модели. Экспорт — ONNX.
> Исполнение — ONNX Runtime Web в браузере. Python Runtime не входит в веб-приложение.
>
> **[РЕАЛИЗОВАНО]** структура `ai/`, фиксированные зависимости, манифест модели и его
> валидация, два манифеста с настоящими sha256, локальные ONNX-артефакты, создание сессий
> в браузере; пайплайны распознавания по-прежнему явно помечены как заглушки.
>
> **[ПЛАНИРУЕТСЯ]** inference и передача результата в Rust, оценка/калибровка;
> обучение не планируется на этом этапе.

## Два мира

```text
ML Lab (Python, только dev)              Web runtime (TypeScript + Rust WASM)
───────────────────────────────         ──────────────────────────────────────
pretrained checkpoint                    ONNX-артефакт (external/static asset)
  → preprocessing                         → ONNX Runtime Web → tensor-вывод
  → оценка/калибровка                     → web-bridge → ml-runtime (контракты)
  → export_onnx                           → furniture-recognition
  → validate_export                       → пользовательская проверка
  → manifest + sha256                     → room-geometry (мм)
```

Обмен между мирами — файлы ONNX и JSON-манифесты, а не вызовы Python из браузера.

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
- не добавлять Python-код в веб-рантайм;
- не выдавать заглушки за работающие пайплайны.

Результаты моделей остаются гипотезами: калибровка и подтверждение пользователем обязательны,
прежде чем значение попадёт в геометрию комнаты. См.
[ONNX_RUNTIME_WEB.md](../engineering/ONNX_RUNTIME_WEB.md).
