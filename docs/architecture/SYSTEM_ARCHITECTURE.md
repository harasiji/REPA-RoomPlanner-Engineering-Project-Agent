# Системная архитектура

> **[ПРИНЯТО]** модульная архитектура, минимальное дублирование логики, единые контракты.
>
> **[РЕАЛИЗОВАНО]** каталоги и зависимости между 17 Rust-библиотеками объявлены в
> `Cargo.toml`; бизнес-логика отсутствует.
>
> **[ПЛАНИРУЕТСЯ]** конкретные API модулей, форматы хранения и протокол синхронизации.

## Компоненты и направление зависимостей

```text
Android (Kotlin/Compose) ─┐
                          ├─> native-bridge ─> room-core ─> room-geometry
iOS (Swift/SwiftUI) ──────┘                     │             ├─ room-scanner
                                                │             └─ layout-engine
                                                ├─ furniture-core ─ furniture-catalog
                                                ├─ furniture-recognition ─ ml-runtime ─ ONNX Runtime
                                                ├─ budget-engine ─ procurement-engine
                                                ├─ voice-parser
                                                ├─ document-export
                                                ├─ storage ─ sync-engine ─ backend/sync
                                                └─ shared-types (все контракты)
                                                   telemetry (наблюдаемость)
```

`shared-types` не зависит от других модулей ядра. `native-bridge` — единственный публичный
вход для мобильных платформ. `ml-runtime` не зависит от бизнес-правил распознавания: он
возвращает понятные struct-ы, которые интерпретирует `furniture-recognition`.

## Ответственность (кратко)

| Модуль | Ответственность |
| --- | --- |
| `room-core` |'Orchestration проектов, комнат и мебели |
| `room-geometry` | стены, проёмы, полигоны, размеры в мм |
| `room-scanner` | ввод данных сканирования и ручных размеров |
| `furniture-core` | домен мебели |
| `furniture-catalog` | товары, поставщики, доступность |
| `furniture-recognition` | превращение ML-вывода в доменные объекты |
| `layout-engine` | расстановка, проходы, совместимость |
| `budget-engine` | сметы и лимиты |
| `procurement-engine` | сценарии закупок |
| `voice-parser` | структурированные намерения из речи |
| `document-export` | PDF/XLSX |
| `shared-types` | контракты, базовые типы |
| `ml-runtime` | вывод ONNX на устройстве |
| `native-bridge` | FFI и версия контракта |
| `storage` | локальные данные, очередь изменений |
| `sync-engine` | синхронизация |
| `telemetry` | диагностика без персональных данных |

## Процессы и потоки

- [ПРИНЯТО] вычисления выполняются на смартфоне, Python-рантайм мобильным приложением
  не используется.
- [ПРЕДЛОЖЕНО] длительные операции (сканирование, расстановка, экспорт) выполняются
  асинхронно и возвращают результат через callback/promise; конкретный механизм — в
  [NATIVE_BRIDGE.md](NATIVE_BRIDGE.md).
- [ПРЕДЛОЖЕНО] серверные сервисы из `backend/` подключаются только для синхронизации
  и справочников.
