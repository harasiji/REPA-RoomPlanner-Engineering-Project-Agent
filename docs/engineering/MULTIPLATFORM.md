# Мультиплатформенность и поставка

> **[ПРИНЯТО]** один React-код => адаптивный сайт и PWA; нативные обёртки Android/iOS
> создаются из той же production-сборки через Capacitor. Отдельные UI под разные ОС не ведутся.
>
> **[РЕАЛИЗОВАНО]** адаптивная оболочка без телефонного фрейма, манифест PWA, иконки,
> service worker с офлайн-оболочкой, проекты Capacitor `apps/web/android` и `apps/web/ios`,
> workflow сборки и публикации релиза.
>
> **[ТРЕБУЕТ СРЕДЫ]** выполнение workflow на GitHub: APK собирается на Linux, IPA — только
> на macOS с Xcode и секретами подписи. В локальном окружении Linux/Xcode нет, поэтому
> готовый IPA и опубликованный релиз отсюда получить нельзя.

## Матрица платформ

| Платформа | Как запускается | Статус |
| --- | --- | --- |
| Браузер на компьютере | адаптивный сайт | [РЕАЛИЗОВАНО] |
| Телефон/планшет через браузер | адаптивный сайт, «Добавить на главный экран» | [РЕАЛИЗОВАНО] |
| Android | PWA или APK из Capacitor | [РЕАЛИЗОВАНО] проект и CI; установка через PWA работает |
| iOS | PWA (`apple-mobile-web-app-capable`) или IPA из Capacitor | [РЕАЛИЗОВАНО] PWA и проект; IPA требует macOS/Xcode |
| Офлайн | service worker кэширует оболочку, проект хранится в `localStorage` | [РЕАЛИЗОВАНО] без больших ONNX-весов |

## Что делает service worker

- Накопительный кэш только оболочки: `/`, `/index.html`, манифест, иконки.
- Навигация: сеть с fallback на кэшированный `index.html`.
- Статические JS/CSS/WASM: cache-first с догрузкой в фоне.
- `/models/` и `/ort/` намеренно не кэшируются: это десятки мегабайт, и проверка
  SHA-256 в runtime должна видеть актуальный файл. Без сети распознавание по фото
  сообщит об ошибке загрузки, остальной сценарий продолжает работать.

## Capacitor

Конфигурация: `apps/web/capacitor.config.json` (`appId: ru.repa.app`, `webDir: dist`).
Нативные проекты созданы командами `npx cap add android` и `npx cap add ios` и хранятся
в Git; скопированные веб-ассеты и артефакты сборки игнорируются встроенными `.gitignore`.

Локальные команды:

```sh
cd apps/web
npm run cap:sync      # npm run build && cap sync
npm run android:open  # Android Studio (нужны JDK 21 и Android SDK 36)
npm run ios:open      # Xcode (только macOS)
```

## GitHub Release

Workflow `.github/workflows/native-release.yml` запускается по тегу `v*` или вручную.

1. `web` — Node.js 22, Rust + `wasm32-unknown-unknown`, `wasm-pack`, `npm ci`,
   `npm run wasm:build`, `npm run build`; артефакт `web-dist`.
2. `android` — JDK 17 для `setup-android`/`sdkmanager`, затем JDK 21 для Capacitor 8 и Gradle;
   Android SDK 36, `npx cap sync android`, `assembleDebug`; артефакт `REPA-debug.apk`
   (подписан debug-ключом, пригоден для установки).
3. `ios` — macOS, `npx cap sync ios`; при наличии секретов подписи собирается `REPA.ipa`,
   иначе — `REPA-simulator.zip` без подписи.
4. `release` — `softprops/action-gh-release` прикладывает `.apk`, `.ipa` и `.zip` к релизу.

Секреты для подписанного IPA: `APPLE_CERTIFICATE_P12` (base64),
`APPLE_CERTIFICATE_PASSWORD`, `APPLE_TEAM_ID`. Для подписанного release-APK дополнительно
потребуется keystore и его пароль; сейчас в CI собирается debug APK.

Ограничение честности: наличие workflow не означает, что релиз уже опубликован. Файлы
появляются в разделе Releases только после успешного прогона на инфраструктуре GitHub.
