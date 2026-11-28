# Веб-приложение RoomPlanner

> **[ПРИНЯТО]** клиент — веб-приложение на React + TypeScript + Vite; ядро — Rust,
> скомпилированный в WebAssembly; вывод моделей выполняется в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** минимальный каркас: `package.json`, конфигурация TypeScript/Vite,
> `index.html` и статический UI-прототип из восьми экранов 390×844. Зависимости объявлены,
> но не устанавливались: Node.js в окружении инициализации отсутствует. Сборка и запуск
> не проверялись.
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

## Локальный запуск (проверено только описанием конфигурации)

```sh
cd apps/web
npm install
npm run dev
npm run typecheck
npm run build
```

Эти команды не выполнялись в агентском окружении. Требуемая версия Node.js указана в
`engines` файла `package.json`.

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
