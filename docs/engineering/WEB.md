# Веб-приложение

> **[ПРИНЯТО]** стек: React + TypeScript + Vite; ядро Rust компилируется в WebAssembly;
> модели исполняются в браузере через ONNX Runtime Web.
>
> **[РЕАЛИЗОВАНО]** минимальный каркас в `apps/web/`: `package.json` с зафиксированными
> версиями, `tsconfig.json`, `vite.config.ts`, `index.html` и статический UI-прототип
> из восьми экранов 390×844 (`apps/web/src/ui/`).
>
> **[ПЛАНИРУЕТСЯ]** установка зависимостей, сборка, тесты, вызовы ядра и работа с моделями.

## Текущее состояние

Команды `npm install`, `npm run typecheck` и `npm run build` **не выполнялись**: Node.js
в агентском окружении отсутствует. `package-lock.json` пока не создан; после первой реальной
установки **[ПРЕДЛОЖЕНО]** зафиксировать его в Git для воспроизводимости сборки.

Требуемая версия Node.js — `^20.19.0 || >=22.12.0` (поле `engines` в `package.json`).

## Локальные команды (описаны, но не проверены в этом окружении)

```sh
cd apps/web
npm install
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
