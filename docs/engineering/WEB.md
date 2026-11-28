# Веб-приложение

> **[ПРИНЯТО]** стек: React + TypeScript + Vite; ядро Rust компилируется в WebAssembly;
> модели исполняются в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** каркас в `apps/web/`: зафиксированные версии в `package.json` и
> `package-lock.json`,девять экранов 390×844 (`apps/web/src/ui/`), вызовы Rust/WASM из
> `crates/web-bridge`, загрузка и проверка двух локальных ONNX-артефактов через
> `onnxruntime-web`. `npm run typecheck` и `npm run build` выполняются на Node.js 22.23.5.
>
> **[ПЛАНИРУЕТСЯ]** передача структурированного вывода моделей в Rust, реальный inference в UI,
> камера/WebXR и калибровка.

## Текущее состояние

`npm run typecheck` и `npm run build` **выполнены успешно** на Node.js 22.23.5 / npm 10.9.9.
Production-сборка создана в `apps/web/dist/` и в Git не коммитится (см. `.gitignore`).
Предпросмотр сборки открывался в браузере: экран «Модели и ядро» показывает реальные
результаты вызовов Rust/WASM и успешное создание ONNX-сессий для обеих моделей.

Требуемая версия Node.js — `^20.19.0 || >=22.12.0` (поле `engines` в `package.json`).

### Инструменты

- Rust stable + target `wasm32-unknown-unknown` (установлен через `rustup`).
- `wasm-pack` (проверен 0.15.1) для сборки `web-bridge` в формате `--target web`.
- Для host-линковки в окружении без системного `cc` использовался внешний GCC из
  Bootlin toolchain через `CC`/`CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER`. Это
  локальная особенность окружения, не часть рецепта сборки для обычной машины.

## Локальные команды

```sh
cd apps/web
npm ci             # воспроизводимая установка по package-lock.json
npm run wasm:build # wasm-pack → apps/web/generated/web-bridge
npm run models:sync # локальные ONNX-файлы и ORT-wasm в public/ (из локального каталога)
npm run dev        # локальный сервер разработки (predev вызывает models:sync)
npm run typecheck  # проверка TypeScript
npm run build      # prebuild → models:sync, затем tsc --noEmit && vite build
npm run preview    # просмотр сборки
```

`npm run wasm:build` должен выполняться после изменений в `crates/web-bridge/`.
Сгенерированный пакет, `public/models/`, `public/ort/` и `dist/` в Git не попадают.
Веса скачиваются локально в `models/artifacts/` согласно `models/README.md`; сценарий
`models:sync` ссылается на них или копирует в `public/`.

## Структура

```text
apps/web/
├── index.html
├── package.json
├── vite.config.ts
├── scripts/sync-runtime-assets.mjs
├── public/models/           # локальные ONNX-артефакты (не в Git)
├── public/ort/              # ORT-wasm для браузера (не в Git)
├── generated/web-bridge/    # вывод wasm-pack (не в Git)
└── src/
    ├── App.tsx
    ├── core/wasm.ts         # инициализация и вызовы Rust/WASM
    ├── models/catalog.ts    # зеркало манифестов с sha256
    ├── models/runtime.ts    # проверка sha256 и создание ONNX-сессий
    ├── ui/models-screen.tsx # экран проверки ядра и моделей
    └── ui/screens.tsx       # демонстрационные экраны прототипа
```

Подробности — в [UI_PROTOTYPE.md](UI_PROTOTYPE.md) и
[ONNX_RUNTIME_WEB.md](ONNX_RUNTIME_WEB.md).

## Границы

1. TypeScript отвечает за UI, камеру/WebXR и вызов ONNX Runtime Web.
2. Rust-ядро компилируется в WASM и вызывается только через `web-bridge`.
3. DOM-объекты не попадают в Rust; передаются нейтральные структуры в миллиметрах.
4. Python остаётся в `ai/` и не входит в браузерный bundle.
5. Сгенерированные WASM-биндинги, веса, ORT-wasm и `dist/` не коммитятся.
6. Экран «Модели и ядро» проверяет артефакты и создаёт сессии, но не запускает inference.

См. [WEB_BRIDGE.md](../architecture/WEB_BRIDGE.md) и
[ONNX_RUNTIME_WEB.md](ONNX_RUNTIME_WEB.md).
