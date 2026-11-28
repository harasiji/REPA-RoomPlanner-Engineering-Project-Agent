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

Эти команды не подтверждены в агентском окружении: `cargo` и `rustc` там отсутствуют.
`cargo check --workspace`, запущенный на хосте, прервался из-за отсутствия системного
линкера `cc`; утверждения о проверенной компиляции поэтому нет. Сборка в WebAssembly
пока не выполнялась.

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
под работающий функционал.

## Политика зависимостей

- внешние зависимости добавляются только при реальной необходимости (сейчас — `serde`);
- внутренние связи описаны через `workspace.dependencies` и отражают архитектуру;
- версии фиксируются в корневом манифесте; compile-time features не включаются без нужды.

См. [RUST_CORE.md](../architecture/RUST_CORE.md).
