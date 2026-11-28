# Глубина

**[РЕАЛИЗОВАНО]** добавлен `depth-anything-v2-small` версии `0.1.0`:
`depth-anything-v2-small/0.1.0/manifest.json`. Источник ONNX — Hugging Face
`onnx-community/depth-anything-v2-small-ONNX`, лицензия Small — Apache-2.0
(версии Base/Large/Giant — CC-BY-NC-4.0 и в каталог не включены).

Артефакт `model.onnx` и внешний файл `model.onnx_data` лежат локально в
`models/artifacts/depth/depth-anything-v2-small/0.1.0/`, не коммитятся и имеют
настоящие контрольные суммы в манифесте. Проверены `onnx.checker`, вход/выход и
создание ONNX Runtime Web-сессии с явно смонтированными внешними данными.

**[ПЛАНИРУЕТСЯ]** сравнение с эталоном и калибровка. Модель возвращает относительную
глубину: без калибровки результат не считается физическим измерением.
`validation_status: not_validated` сохранён до прохождения этих проверок.

Формат каталога описан в `../../README.md`.
