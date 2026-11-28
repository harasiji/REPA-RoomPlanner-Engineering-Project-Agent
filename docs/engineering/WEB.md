# Веб-приложение

> **[ПРИНЯТО]** стек: React + TypeScript + Vite; ядро Rust компилируется в WebAssembly;
> модели исполняются в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** адаптивный сайт в `apps/web/src/site/` без телефонного фрейма: обмер,
> проёмы, ограничения, своя мебель, автоматическая расстановка в Rust/WASM, закупка,
> смета из конкретных предложений, импорт объявлений, каталог Столплита с габаритами
> в миллиметрах, экспорт и офлайн-оболочка PWA.
> Экран диагностики удалён: ядро работает через расстановку, модели — через распознавание
> мебели по фото и проверку качества снимка глубиной. PWA-оболочка и проекты Capacitor
> для Android/iOS добавлены; `npm run typecheck` и `npm run build` проходят на Node.js 22.23.5.
>
> **[ПЛАНИРУЕТСЯ]** передача структурированного вывода моделей в Rust, камера/WebXR,
> калибровка и подписанные store-сборки.

## Текущее состояние

`npm run typecheck` и `npm run build` **выполнены успешно** на Node.js 22.23.5 / npm 10.9.9.
Production-сборка создана в `apps/web/dist/` и в Git не коммитится (см. `.gitignore`).
Расстановка пересчитывается в Rust/WASM автоматически; распознавание по фото запускает
обе ONNX-сессии в браузере и требует подтверждения реальных размеров пользователем.
`scripts/parse-stolplit.mjs` собирает из sitemap магазина реальные карточки мебели,
переводит размеры в мм и записывает снимок в `src/site/catalogs/`; он доступен в разделах
«Мебель» (таблица и кнопки «В список / В чертёж») и «Закупки».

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

`npm run typecheck` и `npm run build` выполняются после изменений в UI; конфигурация
PWA описана в [MULTIPLATFORM.md](MULTIPLATFORM.md). APK и iOS-артефакты собираются в CI
по тегу `v*`, подписанный IPA требует macOS и секретов Apple.

`npm run wasm:build` должен выполняться после изменений в `crates/web-bridge/`.
Сгенерированный пакет, `public/models/`, `public/ort/` и `dist/` в Git не попадают.
Веса скачиваются локально в `models/artifacts/` согласно `models/README.md`; сценарий
`models:sync` ссылается на них или копирует в `public/`.

## Структура

```text
apps/web/
├── index.html
├── capacitor.config.json    # нативные обёртки Android/iOS
├── android/ ios/            # проекты Capacitor (в Git, без скопированных ассетов)
├── package.json
├── vite.config.ts
├── scripts/sync-runtime-assets.mjs
├── public/
│   ├── manifest.webmanifest # PWA
│   ├── sw.js                # офлайн-оболочка
│   ├── icons/               # PNG/SVG-иконки
│   ├── models/              # локальные ONNX-артефакты (не в Git)
│   └── ort/                 # ORT-wasm для браузера (не в Git)
├── generated/web-bridge/    # вывод wasm-pack (не в Git)
└── src/
    ├── App.tsx              # адаптивная оболочка сайта
    ├── core/wasm.ts         # инициализация и вызовы Rust/WASM
    ├── models/              # каталог, sha256 и ONNX-сессии
    ├── site/                # рабочие разделы, состояние, смета, голосовой ввод
    └── ui/                  # архивный прототип экранов 390×844
```

Подробности — в [UI_PROTOTYPE.md](UI_PROTOTYPE.md) и
[ONNX_RUNTIME_WEB.md](ONNX_RUNTIME_WEB.md).

## Границы

1. TypeScript отвечает за UI, камеру/WebXR и вызов ONNX Runtime Web.
2. Rust-ядро компилируется в WASM и вызывается только через `web-bridge`.
3. DOM-объекты не попадают в Rust; передаются нейтральные структуры в миллиметрах.
4. Python остаётся в `ai/` и не входит в браузерный bundle.
5. Сгенерированные WASM-биндинги, веса, ORT-wasm и `dist/` не коммитятся.
6. Раздел «Диагностика» проверяет артефакты и создаёт сессии, но не запускает inference.
7. Нативные сборки и публикация релиза выполняются в GitHub Actions, не в репозитории.

См. [WEB_BRIDGE.md](../architecture/WEB_BRIDGE.md) и
[ONNX_RUNTIME_WEB.md](ONNX_RUNTIME_WEB.md).
