# Android

> **[ПРИНЯТО]** Kotlin, Jetpack Compose, Android SDK, ARCore, Native Bridge.
>
> **[РЕАЛИЗОВАНО]** минимальная структура Gradle-проекта и Compose-экран-заглушка.
>
> **[ПЛАНИРУЕТСЯ]** реальные экраны, AR-сканирование и подключение ядра.

## Структура

```text
apps/mobile/android/
├── settings.gradle.kts
├── build.gradle.kts
├── gradle.properties
├── gradle/libs.versions.toml     # версии (предложение)
└── app/
    ├── build.gradle.kts
    └── src/main/
        ├── AndroidManifest.xml
        ├── java/com/roomplanner/app/MainActivity.kt
        └── res/values/{strings.xml,themes.xml}
```

## Правила

- UI на Compose; бизнес-правила не пишутся в Kotlin — они вызывают ядро через `native-bridge`.
- Кадры камеры/ARCore превращаются в нейтральную структуру (bytes + размер + format)
  до передачи в Rust; платформенные типы не пересекают границу.
- Долгие операции не запускаются в главном потоке; результат доставляется асинхронно.
- `local.properties`, keystore и Google Services конфиги в Git не попадают.
- Версии AGP/Kotlin/Compose в `libs.versions.toml` выбраны как отправная точка и требуют
  проверки в среде с Android SDK.

## Состояние сборки

Android SDK и Gradle в окружении инициализации недоступны. Проект **не собирался**;
утверждение об успешной сборке не делается. См. [NATIVE_BRIDGE.md](../architecture/NATIVE_BRIDGE.md)
до выбора FFI-инструментария.
