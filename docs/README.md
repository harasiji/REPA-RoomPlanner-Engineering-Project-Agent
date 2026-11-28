# Документация REPA

Карта документации и единые правила обозначения статусов. Документы описывают
утверждённую архитектуру и текущее состояние репозитория, а не желаемый продукт.

## Обозначения

| Маркер | Значение |
| --- | --- |
| **[ПРИНЯТО]** | решение зафиксировано владельцем; изменять только по его указанию |
| **[ПРЕДЛОЖЕНО]** | рабочая гипотеза; не является окончательным выбором |
| **[ПЛАНИРУЕТСЯ]** | будущая функциональность, её нет в репозитории |
| **[РЕАЛИЗОВАНО]** | присутствует и проверено в рабочем приложении; заглушки так не маркируются |

Каждый документ начинается с блока статуса. Если в тексте говорится о возможности продукта,
но нет маркера **[РЕАЛИЗОВАНО]** — этой возможности в коде нет.

## Архитектура

- [OVERVIEW.md](architecture/OVERVIEW.md) — общая картина и границы.
- [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) — компоненты и зависимости.
- [DATA_FLOW.md](architecture/DATA_FLOW.md) — путь данных от сканирования до экспорта.
- [WEB_BRIDGE.md](architecture/WEB_BRIDGE.md) — TypeScript ↔ Rust (WASM) и ONNX Runtime Web.
- [AR_RECOGNITION.md](architecture/AR_RECOGNITION.md) — набросок подключения сканирования в браузере.
- [RUST_CORE.md](architecture/RUST_CORE.md) — 17 библиотек ядра.
- [AI_ARCHITECTURE.md](architecture/AI_ARCHITECTURE.md) — ML Lab и исполнение моделей в браузере.
- [OFFLINE_FIRST.md](architecture/OFFLINE_FIRST.md) — локальный приоритет и синхронизация.
- [ALGORITHMS.md](architecture/ALGORITHMS.md) — планируемые алгоритмы (не реализованы).
- [DECISIONS.md](architecture/DECISIONS.md) — реестр архитектурных решений.

## Инженерия

[WEB.md](engineering/WEB.md), [RUST.md](engineering/RUST.md),
[PYTHON_ML.md](engineering/PYTHON_ML.md), [ONNX_RUNTIME_WEB.md](engineering/ONNX_RUNTIME_WEB.md),
[TESTING.md](engineering/TESTING.md), [DATA_CONTRACTS.md](engineering/DATA_CONTRACTS.md).

## Продукт

[VISION.md](product/VISION.md), [REQUIREMENTS.md](product/REQUIREMENTS.md),
[ROADMAP.md](product/ROADMAP.md).
