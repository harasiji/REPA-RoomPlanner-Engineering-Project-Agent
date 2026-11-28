//! Граница между TypeScript-фронтендом и Rust-ядром, скомпилированным в WebAssembly.
//!
//! **[ПРИНЯТО]** веб-приложение на React + TypeScript + Vite; ядро — Rust → WASM;
//! геометрия хранится и передаётся только в миллиметрах.
//! **[РЕАЛИЗОВАНО]** сборка через `wasm-pack --target web`; контракт `web-bridge/v1`.
//! **[ПЛАНИРУЕТСЯ]** передача нейтральных структур вывода моделей в Rust.

use wasm_bindgen::prelude::*;

/// Версия публичного контракта, чтобы frontend мог проверить совместимость.
#[wasm_bindgen]
pub fn contract_version() -> String {
    "web-bridge/v1".to_string()
}

/// Площадь комнаты в квадратных миллиметрах.
///
/// Возвращает ошибку на неположительных размерах и при переполнении `i64`,
/// чтобы frontend не получил молчаливо неверное значение.
#[wasm_bindgen]
pub fn room_area_mm2(width_mm: i64, depth_mm: i64) -> Result<i64, JsValue> {
    if width_mm <= 0 || depth_mm <= 0 {
        return Err(JsValue::from_str("размеры комнаты должны быть положительными"));
    }
    width_mm
        .checked_mul(depth_mm)
        .ok_or_else(|| JsValue::from_str("переполнение при расчёте площади"))
}

/// Площадь комнаты в квадратных метрах. Перевод выполняется ядром, но результат
/// остаётся гипотезой до калибровки источника размеров.
#[wasm_bindgen]
pub fn room_area_m2(width_mm: i64, depth_mm: i64) -> Result<f64, JsValue> {
    Ok(room_area_mm2(width_mm, depth_mm)? as f64 / 1_000_000.0)
}

/// Перевод линейного размера из мм в см только для отображения в UI.
#[wasm_bindgen]
pub fn mm_to_cm(mm: i64) -> f64 {
    mm as f64 / 10.0
}

/// Проверка, что предмет с габаритами и зазором помещается в комнату.
/// Все аргументы — миллиметры; `clearance_mm` — минимальный проход вокруг предмета.
#[wasm_bindgen]
pub fn fits_with_clearance(
    room_width_mm: i64,
    room_depth_mm: i64,
    item_width_mm: i64,
    item_depth_mm: i64,
    clearance_mm: i64,
) -> Result<bool, JsValue> {
    if room_width_mm <= 0 || room_depth_mm <= 0 || item_width_mm <= 0 || item_depth_mm <= 0 || clearance_mm < 0 {
        return Err(JsValue::from_str("некорректные размеры: ожидаются положительные мм и неотрицательный зазор"));
    }
    let needed_width = item_width_mm
        .checked_add(clearance_mm.checked_mul(2).ok_or_else(|| JsValue::from_str("переполнение зазора"))?)
        .ok_or_else(|| JsValue::from_str("переполнение ширины"))?;
    let needed_depth = item_depth_mm
        .checked_add(clearance_mm.checked_mul(2).ok_or_else(|| JsValue::from_str("переполнение зазора"))?)
        .ok_or_else(|| JsValue::from_str("переполнение глубины"))?;
    Ok(needed_width <= room_width_mm && needed_depth <= room_depth_mm)
}
