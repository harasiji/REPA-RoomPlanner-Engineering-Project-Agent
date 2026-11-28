# Mobile каркасы

**[ПРИНЯТО]** Android — Kotlin + Jetpack Compose + Android SDK + ARCore; iOS — Swift +
SwiftUI + Apple SDK + ARKit. Обе платформы взаимодействуют с общим Rust-ядром через Native
Bridge (`crates/native-bridge`). Исходники находятся в `android/` и `ios/`.

**[РЕАЛИЗОВАНО]** минимальные UI-заглушки, не содержащие бизнес-логики и не заявляющие о
рабочем функционале. Ни один мобильный проект не собирался: SDK/Gradle/Xcode в окружении
инициализации отсутствуют.

**[ПЛАНИРУЕТСЯ]** подключение `native-bridge`, сканирование комнаты, 2D/3D-планировки,
редактирование результатов распознавания.

Инженерные инструкции: [../docs/engineering/ANDROID.md](../../docs/engineering/ANDROID.md)
и [../docs/engineering/IOS.md](../../docs/engineering/IOS.md).
