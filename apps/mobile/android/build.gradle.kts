// Корневой build-файл Android-проекта.
// Версии вынесены в gradle/libs.versions.toml и являются предложением, не проверенным сборкой.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
}
