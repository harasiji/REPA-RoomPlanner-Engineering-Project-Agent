# Веб-приложение REPA

> **[ПРИНЯТО]** один код для телефона, планшета и компьютера: адаптивный сайт, установимый
> как PWA. Нативные обёртки iOS/Android создаются из той же production-сборки через Capacitor.
> Ядро — Rust → WebAssembly; вывод моделей — в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** рабочий сценарий: ввод/голосовой разбор размеров, проёмы, ограничения
> бюджета, материала и способа закупки, своя мебель, автоматическая расстановка в Rust/WASM
> с проверкой проходов и дверей. Фото распознаётся локально: `yolo11n-seg` находит мебель,
> `depth-anything-v2-small` проверяет качество снимка; реальные размеры задаёт пользователь.
> Смета составляется из конкретных предложений, импорт объявлений CSV/JSON со сверкой параметров,
> CSV/JSON-выгрузка, печать/PDF, локальное сохранение и офлайн-оболочка PWA.
>
> **[ТРЕБУЕТ ПОДКЛЮЧЕНИЯ]** камера/AR, живые цены и наличие, API маркетплейсов, ЭДО.
> **[ПЛАНИРУЕТСЯ]** калибровка моделей в метры, 3D-план, серверная синхронизация.

## Структура

```text
apps/web/
├── index.html                  # PWA-метаданные
├── capacitor.config.json       # appId, appName, webDir
├── android/                    # проект Android (Capacitor)
├── ios/                        # проект iOS (Capacitor)
├── public/
│   ├── manifest.webmanifest    # манифест PWA
│   ├── sw.js                   # офлайн-оболочка (без кэша больших ONNX-файлов)
│   ├── icons/                  # PNG/SVG-иконки
│   ├── models/                 # локальные ONNX-артефакты (не в Git)
│   └── ort/                    # ORT-wasm для браузера (не в Git)
├── generated/web-bridge/       # вывод wasm-pack (не в Git)
├── scripts/sync-runtime-assets.mjs
└── src/
    ├── App.tsx                 # оболочка сайта, навигация, PWA-установка
    ├── main.tsx                # точка входа и регистрация service worker
    ├── styles.css              # адаптивные стили и печать/PDF
    ├── core/wasm.ts            # инициализация и вызовы Rust/WASM
    ├── models/                 # каталог, проверка весов, inference YOLO и глубины
    └── site/                   # разделы, состояние, голос, смета, предложения
```

## Локальный запуск

```sh
cd apps/web
npm ci
npm run wasm:build # после изменений в crates/web-bridge
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # production-сборка в dist/
npm run preview    # http://localhost:4173
```

Проверено на Node.js 22.23.5 / npm 10.9.9: `typecheck` и `build` проходят без ошибок.
Сборка WASM требует Rust, target `wasm32-unknown-unknown` и `wasm-pack`.
Локальные ONNX-веса подготавливаются по [models/README.md](../../models/README.md) и
публикуются в `public/models/` сценарием `npm run models:sync`; бинарники в Git не попадают.

## Нативные сборки

```sh
npm run cap:sync      # собрать dist/ и скопировать в android/ и ios/
npm run android:open  # Android Studio; собирается APK
npm run ios:open      # только macOS + Xcode; собирается IPA
```

CI workflow `.github/workflows/native-release.yml` при теге `v*` собирает веб-сборку,
APK на `ubuntu-latest` и iOS-артефакт на `macos-latest`, затем прикладывает файлы к GitHub
Release. Подписанный IPA требует секретов `APPLE_CERTIFICATE_P12`,
`APPLE_CERTIFICATE_PASSWORD` и `APPLE_TEAM_ID`; без них создаётся симуляторный `.app`
в ZIP. Для подписанного release-APK нужен keystore — в workflow по умолчанию собирается
устанавливаемый debug APK. Публикация релиза требует прав `contents: write` и запуска
на GitHub, локально релиз создан быть не может.

## Границы

- Все геометрические размеры внутри системы — целые миллиметры; см/м² только для UI.
- Расстановка и проверка проходов вычисляются в Rust; TypeScript передаёт JSON-контракт.
- Результаты моделей не считаются измерениями без калибровки и ручной проверки.
- Данные проекта хранятся в `localStorage`; серверной синхронизации пока нет.
- PWA кэширует оболочку; ONNX-веса и ORT остаются сетевыми ресурсами.

См. [WEB.md](../../docs/engineering/WEB.md),
[MULTIPLATFORM.md](../../docs/engineering/MULTIPLATFORM.md),
[WEB_BRIDGE.md](../../docs/architecture/WEB_BRIDGE.md),
[ONNX_RUNTIME_WEB.md](../../docs/engineering/ONNX_RUNTIME_WEB.md).
