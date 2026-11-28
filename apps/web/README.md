# Веб-приложение RoomPlanner

> **[ПРИНЯТО]** клиент — веб-приложение на React + TypeScript + Vite; ядро — Rust,
> скомпилированный в WebAssembly; вывод моделей выполняется в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** минимальный каркас: `package.json`, конфигурация TypeScript/Vite,
> `index.html` и статический UI-прототип из восьми экранов 390×844. `npm run typecheck`
> и `npm run build` выполнены на Node.js 22.23.5; production-сборка находится в `dist/`.
>
> **[ПЛАНИРУЕТСЯ]** вызовы ядра через `web-bridge`, работа с камерой/WebXR, загрузка моделей,
> тесты и доработка прототипа по исходным макетам.

## Структура

```text
apps/web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx        # выбор экрана и оболочка приложения
    ├── main.tsx       # точка входа React
    ├── styles.css     # токены и стили прототипа
    └── ui/            # экраны, компоненты и демо-данные
```

## Локальный запуск

```sh
cd apps/web
npm ci
npm run dev        # разработка: http://localhost:5173
npm run typecheck
npm run build      # production-сборка в dist/
npm run preview    # просмотр сборки: http://localhost:4173
```

Проверено на Node.js 22.23.5 / npm 10.9.9: `typecheck` и `build` проходят без ошибок.
`package-lock.json` зафиксирован. Требуемая версия Node.js указана в `engines` файла
`package.json`.

## Границы

- TypeScript отвечает за UI, камеру браузера и вызов ONNX Runtime Web.
- Rust через `web-bridge` отвечает за доменные правила и геометрию в миллиметрах.
- DOM-объекты (`HTMLVideoElement`, `ImageBitmap`, `XRFrame`) не передаются в ядро:
  граница получает нейтральное представление кадра.
- `onnxruntime-web` объявлен как зависимость, но код загрузки моделей отсутствует.
- Python используется только в `ai/` на этапе разработки и экспорта, не в браузере.

См. [WEB_BRIDGE.md](../../docs/architecture/WEB_BRIDGE.md),
[ONNX_RUNTIME_WEB.md](../../docs/engineering/ONNX_RUNTIME_WEB.md),
[WEB.md](../../docs/engineering/WEB.md) и
[UI_PROTOTYPE.md](../../docs/engineering/UI_PROTOTYPE.md).
