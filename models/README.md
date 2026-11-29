# Хранилище моделей

**[ПРИНЯТО]** в репозитории хранятся только метаданные и манифесты; бинарные веса
(ONNX, PyTorch) в Git не попадают. Модели исполняются в браузере через ONNX Runtime Web.

**[РЕАЛИЗОВАНО]** три манифеста с настоящими sha256: `yolo11n-seg` (segmentation),
`depth-anything-v2-small` (depth) и `room-size-arkit` (rooms, обучен на ARKitScenes).
Локальные ONNX-артефакты лежат в `models/artifacts/`, игнорируются Git и публикуются
в `apps/web/public/models/` сценарием `apps/web/scripts/sync-runtime-assets.mjs`.
Все манифесты проходят `ai/registry/validation.py` и JSON-схему
`models/registry/model-manifest.schema.json`.

Кандидат `yolo11n` (detection) удалён: для него не было экспортировано ONNX и его
`sha256`-заглушка корректно отклонялась валидатором. Это не означает отказ от детекции —
нужно добавить настоящий артефакт и манифест.

```text
models/
├── registry/                # схема манифеста и правила версионирования
├── catalog/                 # по одной версии на каталог задачи
│   ├── segmentation/
│   ├── depth/
│   ├── rooms/
│   └── material/
├── artifacts/               # локальные ONNX-файлы, не в Git
├── staging/                 # кандидаты после экспорта, до проверки
└── rejected/                # отклонённые версии с причиной в манифесте
```

Именование версии: `catalog/<task>/<model-name>/<X.Y.Z>/manifest.json`.
`X.Y.Z` — семантическая версия модели, не версия приложения. Манифест создаётся в
`ai/registry/manifest.py` и проверяется `ai/registry/validation.py`.

## Локальная установка весов

```sh
mkdir -p models/artifacts/segmentation/yolo11n-seg/0.1.0 \
         models/artifacts/depth/depth-anything-v2-small/0.1.0
curl -fL https://huggingface.co/mobilint/YOLO11n-seg/resolve/main/yolo11n-seg.onnx \
  -o models/artifacts/segmentation/yolo11n-seg/0.1.0/model.onnx
curl -fL https://huggingface.co/onnx-community/depth-anything-v2-small-ONNX/resolve/main/onnx/model.onnx \
  -o models/artifacts/depth/depth-anything-v2-small/0.1.0/model.onnx
curl -fL https://huggingface.co/onnx-community/depth-anything-v2-small-ONNX/resolve/main/onnx/model.onnx_data \
  -o models/artifacts/depth/depth-anything-v2-small/0.1.0/model.onnx_data
sha256sum models/artifacts/*/*/*/*
cd apps/web && npm run models:sync
```

Ожидаемые контрольные суммы указаны в манифестах. Модель допускается к использованию
только если заполнены `sha256`, `source`, `license`, `input_schema`, `output_schema` и
пройдена проверка экспорта; калибровка обязательна, если результат интерпретируется
как измерение. Сейчас `validation_status: not_validated` у обеих моделей: создана и
проверена ONNX-сессия, но сравнение с эталоном и калибровка не выполнялись.

`yolo11n-seg` — AGPL-3.0, перед коммерческим использованием нужна правовая проверка.
Depth Anything V2 Small — Apache-2.0 и даёт только относительную глубину.
`room-size-arkit` обучен на ARKitScenes (Apple Dataset License) и даёт гипотезу
размеров комнаты по одному фото; без калибровки это не измерение.

Локально обученный регрессор комнаты копируется из `ai/artifacts/room_size.onnx` в
`models/artifacts/rooms/room-size-arkit/0.1.0/model.onnx` и публикуется тем же
`npm run models:sync`. Сборки без артефакта продолжают работать: оценка размеров
по фото показывает ошибку загрузки модели.
