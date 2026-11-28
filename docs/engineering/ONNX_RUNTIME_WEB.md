# ONNX Runtime Web

> **[ПРИНЯТО]** модели исполняются в браузере через `onnxruntime-web`; ядро Rust получает
> структурированный вывод через `web-bridge`. Экспорт из Python Lab — в ONNX. Python Runtime
> не входит в веб-приложение.
>
> **[РЕАЛИЗОВАНО]** зависимость `onnxruntime-web` 1.31.1, локальные ONNX-артефакты
> `yolo11n-seg` и `depth-anything-v2-small`, проверка SHA-256 и создание сессий в браузере.
> Для внешних данных Depth Anything V2 используется `sessionOptions.externalData`: ORT Web
> не монтирует `model.onnx_data` по относительному пути автоматически.
>
> **[ПЛАНИРУЕТСЯ]** inference в UI, преобразование тензоров в нейтральные структуры,
> передача результата в Rust, калибровка и проверка качества.

## Контракт исполнения

1. Модель — ONNX-артефакт, описанный манифестом
   `models/catalog/<task>/<name>/<version>/manifest.json`. В репозитории хранится только
   манифест; бинарные веса не коммитятся.
2. `apps/web/src/models/catalog.ts` зеркалит `sha256` манифестов. Сценарий `npm run models:sync`
   публикует локальные файлы в `public/models/`.
3. `apps/web/src/models/runtime.ts` проверяет SHA-256 каждого файла через Web Crypto и
   создаёт сессию `onnxruntime-web` с backend `wasm`. Inference на этом этапе не запускается.
4. Результат inference будет преобразован в нейтральные структуры без DOM/tensor-типов
   в ядре. **[ПЛАНИРУЕТСЯ]**
5. `web-bridge` передаёт результат в Rust; интерпретация — задача `furniture-recognition`,
   а не runtime. **[ПЛАНИРУЕТСЯ]**
6. Ошибки загрузки/вывода отображаются на экране «Модели и ядро». **[РЕАЛИЗОВАНО]**

## Проверенные артефакты

| Модель | Оператор | sha256 (model.onnx) | Лицензия | Статус |
| --- | --- | --- | --- | --- |
| `yolo11n-seg` | 19 | `dcbabbdc3d9ef9d52d0fd0178d2fcc9558a18d59257001da4c474e841385203b` | AGPL-3.0 | ONNX-сессия создана в браузере |
| `depth-anything-v2-small` | 21 | `345f249eda90f33e0548890f2fe1e89662c1dbb5a8b7c10a50492558f65e85a3` | Apache-2.0 | ONNX-сессия создана в браузере с внешними данными |

Внешний файл `model.onnx_data` Depth Anything V2 имеет sha256
`c4fba31e921953367d8c5348b92296b2bf41f9cef9745ffaca01e2b1653e6d08`.
Манифесты проходят `ai/registry/validation.py` и `models/registry/model-manifest.schema.json`.

`validation_status: not_validated` сохранён намеренно: создание сессии не доказывает
совпадение вывода с эталоном. Не выполнялись `validate_export`, сравнение с PyTorch,
калибровка и оценка латентности. `yolo11n-seg` распространяется по AGPL-3.0 — перед
коммерческим использованием нужна правовая проверка. Depth Anything V2 Small — Apache-2.0;
версии Base/Large/Giant не включены.

## Открытые вопросы [ПРЕДЛОЖЕНО]

- выбор допустимого backend (`wasm` / `webgpu`) и влияние на воспроизводимость;
- квантование и допустимая потеря качества;
- способ доставки больших внешних данных без двойной загрузки в память;
- передача тензоров между ONNX Runtime Web и WASM без лишних копирований.

См. [AI_ARCHITECTURE.md](../architecture/AI_ARCHITECTURE.md) и [WEB.md](WEB.md).
