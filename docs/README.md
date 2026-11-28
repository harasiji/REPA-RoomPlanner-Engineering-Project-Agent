# Документация RoomPlanner

Карта документации и единые правила обозначения статусов. Документы описывают
утверждённую архитектуру и текущее состояние репозитория, а не желаемый продукт.

## Обозначения

| Маркер | Значение |
| --- | --- |
| **[ПРИНЯТО]** | решение зафиксировано в постановке задачи; изменять только по указанию владельца |
| **[ПРЕДЛОЖЕНО]** | рабочая гипотеза; не является окончательным выбором |
| **[ПЛАНИРУЕТСЯ]** | будущая функциональность, её нет в репозитории |
| **[РЕАЛИЗОВАНО]** | реально присутствует на этапе 0 (структура, заглушки, контракты) |

Каждый документ начинается с блока статуса. Если в тексте говорится о возможности продукта,
но нет маркера **[РЕАЛИЗОВАНО]** — этой возможности в коде нет.

## Архитектура

- [OVERVIEW.md](architecture/OVERVIEW.md) — общая картина и границы.
- [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) — компоненты и зависимости.
- [DATA_FLOW.md](architecture/DATA_FLOW.md) — путь данных от сканирования до экспорта.
- [NATIVE_BRIDGE.md](architecture/NATIVE_BRIDGE.md) — Kotlin/Swift ↔ Rust ↔ ONNX, компромиссы FFI.
- [AR_RECOGNITION.md](architecture/AR_RECOGNITION.md) — набросок подключения AR-распознавания.
- [RUST_CORE.md](architecture/RUST_CORE.md) — 17 библиотек ядра.
- [AI_ARCHITECTURE.md](architecture/AI_ARCHITECTURE.md) — ML Lab и исполнение моделей.
- [OFFLINE_FIRST.md](architecture/OFFLINE_FIRST.md) — локальный приоритет и синхронизация.
- [ALGORITHMS.md](architecture/ALGORITHMS.md) — планируемые алгоритмы (не реализованы).
- [DECISIONS.md](architecture/DECISIONS.md) — реестр архитектурных решений.

## Инженерия

[ANDROID.md](engineering/ANDROID.md), [IOS.md](engineering/IOS.md), [RUST.md](engineering/RUST.md),
[PYTHON_ML.md](engineering/PYTHON_ML.md), [ONNX_RUNTIME.md](engineering/ONNX_RUNTIME.md),
[TESTING.md](engineering/TESTING.md), [DATA_CONTRACTS.md](engineering/DATA_CONTRACTS.md).

## Продукт

[VISION.md](product/VISION.md), [REQUIREMENTS.md](product/REQUIREMENTS.md),
[ROADMAP.md](product/ROADMAP.md).
