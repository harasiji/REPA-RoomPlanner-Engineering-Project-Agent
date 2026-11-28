# Rust

> **[ПРИНЯТО]** Rust — основной язык вычислительной системы; модульная архитектура.
>
> **[РЕАЛИЗОВАНО]** корневой `Cargo.toml` (resolver 2, 17 members) и по одному
> `Cargo.toml` + `src/lib.rs` на библиотеку.
>
> **[ПЛАНИРУЕТСЯ]** типы, алгоритмы, ошибки и тесты.

## Команды (после установки Rust)

```sh
cargo metadata --format-version 1 >/dev/null
cargo check --workspace
cargo test --workspace
cargo fmt --all -- --check
```

Ни одна из этих команд не выполнялась при инициализации: `cargo` и `rustc` в окружении
отсутствуют, поэтому утверждения о проверенной компиляции нет.

## Структура библиотеки

```toml
[package]
name = "example-crate"
version.workspace = true
edition.workspace = true
license.workspace = true
publish.workspace = true
```

`src/lib.rs` начинается с doc-comment, в которой явно указаны статусы `[ПРИНЯТО]`,
`[ПРЕДЛОЖЕНО]`, `[ПЛАНИРУЕТСЯ]`, `[РЕАЛИЗОВАНО]`. Фиктивные API и `todo!()` не маскируются
под working chứcionality.

## Политика зависимостей

- внешние зависимости добавляются только при реальной необходимости (сейчас — `serde`);
- внутренние связи описаны через `workspace.dependencies` и отражают архитектуру;
- версии фиксируются в корневом манифесте; compile-time features не включаются без нужды.

См. [RUST_CORE.md](../architecture/RUST_CORE.md).
