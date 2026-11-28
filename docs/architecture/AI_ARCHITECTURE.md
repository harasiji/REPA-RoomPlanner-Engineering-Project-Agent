# Архитектура ML

> **[ПРИНЯТО]** Python — язык разработки моделей (PyTorch, Ultralytics YOLO, OpenCV,
> NumPy, Pandas, ONNX). Используются предварительно обученные модели. Экспорт — ONNX.
> Исполнение — ONNX Runtime Web в браузере. Python Runtime не входит в веб-приложение.
>
> **[РЕАЛИЗОВАНО]** структура `ai/`, фиксированные зависимости, валидация манифестов,
> локальные ONNX-артефакты с настоящими sha256, создание сессий в браузере и inference
> в пользовательском сценарии: `yolo11n-seg` выдаёт рамки мебели, `depth-anything-v2-small`
> проверяет однородность глубины как признак качества снимка. Экран диагностики моделей
> удалён из интерфейса.
>
> **[ПЛАНИРУЕТСЯ]** калибровка в метры и сравнение с PyTorch-эталоном, оценка латентности,
> structured-вывод в Rust; обучение не планируется на этом этапе.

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

## Инструменты ML Lab (только разработка, не браузерный рантайм)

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
