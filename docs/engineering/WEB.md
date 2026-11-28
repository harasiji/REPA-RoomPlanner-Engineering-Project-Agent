# Веб-приложение

> **[ПРИНЯТО]** стек: React + TypeScript + Vite; ядро Rust компилируется в WebAssembly;
> модели исполняются в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** минимальный каркас в `apps/web/`: `package.json` с зафиксированными
> версиями, `tsconfig.json`, `vite.config.ts`, `index.html` и статический UI-прототип
> из восьми экранов 390×844 (`apps/web/src/ui/`). Зависимости установлены, `typecheck`
> и production-сборка выполнены на Node.js 22.23.5.
>
> **[ПЛАНИРУЕТСЯ]** тесты, вызовы ядра и работа с моделями.

## Текущее состояние

`npm run typecheck` и `npm run build` **выполнены успешно** на Node.js 22.23.5 / npm 10.9.9.
Production-сборка создана в `apps/web/dist/` и в Git не коммитится (см. `.gitignore`).
`package-lock.json` зафиксирован для воспроизводимой установки через `npm ci`.
Предпросмотр сборки открывался в браузере, ошибок консоли нет.

Требуемая версия Node.js — `^20.19.0 || >=22.12.0` (поле `engines` в `package.json`).

## Локальные команды

```sh
cd apps/web
npm ci             # воспроизводимая установка по package-lock.json
npm run dev        # локальный сервер разработки
npm run typecheck  # проверка TypeScript
npm run build      # tsc --noEmit && vite build
npm run preview    # просмотр сборки
```

## Структура

```text
apps/web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── styles.css
    └── ui/
        ├── model.ts      # демо-данные и форматирование мм → см/м²
        ├── kit.tsx       # оболочка 390×844, статус-бар, таб-бар, кнопки
        └── screens.tsx   # восемь экранов прототипа
```

Подробности — в [UI_PROTOTYPE.md](UI_PROTOTYPE.md).

## Границы

1. TypeScript отвечает за UI, камеру/WebXR и вызов ONNX Runtime Web.
2. Rust-ядро компилируется в WASM и вызывается только через `web-bridge`.
3. DOM-объекты не попадают в Rust; передаются нейтральные структуры в миллиметрах.
4. Python остаётся в `ai/` и не входит в браузерный bundle.
5. Сгенерированные WASM-биндинги (`apps/web/generated/`) и `dist/` не коммитятся.

См. [WEB_BRIDGE.md](../architecture/WEB_BRIDGE.md) и
[ONNX_RUNTIME_WEB.md](ONNX_RUNTIME_WEB.md).
