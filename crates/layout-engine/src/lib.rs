#![forbid(unsafe_code)]
//! Генерация вариантов расстановки, проверка проходов и совместимости габаритов.
//!
//! **[ПРИНЯТО]** единица измерения — миллиметры; координаты — целые числа.
//! **[РЕАЛИЗОВАНО]** детерминированные 2D-варианты расстановки с проверкой габаритов,
//! зазоров между предметами и зон открывания дверей.
//! **[ПЛАНИРУЕТСЯ]** 3D, оптимизация по стоимости и перенос сложной геометрии в `room-geometry`.

use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomInput {
    pub width_mm: i64,
    pub depth_mm: i64,
    pub height_mm: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpeningInput {
    /// north | south | west | east
    pub side: String,
    pub offset_mm: i64,
    pub width_mm: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FurnitureInput {
    pub id: String,
    pub title: String,
    pub width_mm: i64,
    pub depth_mm: i64,
    pub owned: bool,
    #[serde(default)]
    pub priority: i32,
    /// Требуемый зазор вокруг предмета. Если не задан, используется passageMm.
    #[serde(default)]
    pub clearance_mm: Option<i64>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LayoutInput {
    pub room: RoomInput,
    #[serde(default)]
    pub openings: Vec<OpeningInput>,
    pub items: Vec<FurnitureInput>,
    /// Минимальный проход между предметами и от дверей, мм.
    pub passage_mm: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Placement {
    pub id: String,
    pub x: i64,
    pub y: i64,
    pub width_mm: i64,
    pub depth_mm: i64,
    pub rotated: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RejectedItem {
    pub id: String,
    pub title: String,
    pub reason: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LayoutVariant {
    pub id: String,
    pub title: String,
    pub description: String,
    pub placements: Vec<Placement>,
    pub rejected: Vec<RejectedItem>,
    pub used_area_mm2: i64,
    pub min_clearance_mm: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LayoutResult {
    pub variants: Vec<LayoutVariant>,
    pub warnings: Vec<String>,
}

const WALL_MARGIN_MM: i64 = 80;
const STEP_MM: i64 = 180;

#[derive(Clone, Copy)]
struct Rect {
    x: i64,
    y: i64,
    w: i64,
    h: i64,
    gap: i64,
}

/// Крупные предметы требуют прохода, мелкие (стулья, тумбы) могут стоять ближе.
fn item_gap(item: &FurnitureInput, input: &LayoutInput) -> i64 {
    if let Some(gap) = item.clearance_mm {
        return gap.max(0);
    }
    let compact = [
        "стул",
        "кресл",
        "пуф",
        "банкет",
        "тумб",
        "комод",
        "журнальн",
        "придиванн",
        "столик",
    ];
    let title = item.title.to_lowercase();
    if compact.iter().any(|word| title.contains(word)) {
        input.passage_mm.clamp(0, 250)
    } else {
        input.passage_mm.max(0)
    }
}

/// Мелкий предмет рядом с крупным допускает меньший зазор; между двумя крупными — проход.
fn separated(a: Rect, b: Rect) -> bool {
    let gap = a.gap.min(b.gap);
    let by_x = a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x;
    let by_y = a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y;
    by_x || by_y
}

fn inside_room(rect: Rect, room: &RoomInput) -> bool {
    rect.x >= WALL_MARGIN_MM
        && rect.y >= WALL_MARGIN_MM
        && rect.x + rect.w <= room.width_mm - WALL_MARGIN_MM
        && rect.y + rect.h <= room.depth_mm - WALL_MARGIN_MM
}

fn door_zones(input: &LayoutInput) -> Vec<Rect> {
    input
        .openings
        .iter()
        .map(|opening| {
            let swing = input.passage_mm.max(opening.width_mm);
            match opening.side.as_str() {
                "north" => Rect { x: opening.offset_mm, y: 0, w: opening.width_mm, h: swing, gap: 0 },
                "south" => Rect {
                    x: opening.offset_mm,
                    y: input.room.depth_mm - swing,
                    w: opening.width_mm,
                    h: swing,
                    gap: 0,
                },
                "west" => Rect { x: 0, y: opening.offset_mm, w: swing, h: opening.width_mm, gap: 0 },
                "east" => Rect {
                    x: input.room.width_mm - swing,
                    y: opening.offset_mm,
                    w: swing,
                    h: opening.width_mm,
                    gap: 0,
                },
                _ => Rect { x: -1, y: -1, w: 0, h: 0, gap: 0 },
            }
        })
        .filter(|rect| rect.w > 0 && rect.h > 0)
        .collect()
}

fn valid(rect: Rect, placed: &[Rect], zones: &[Rect], room: &RoomInput) -> bool {
    inside_room(rect, room)
        && placed.iter().all(|other| separated(*other, rect))
        && zones.iter().all(|zone| separated(*zone, rect))
}

fn candidates_walls(item: &FurnitureInput, input: &LayoutInput, clockwise: bool) -> Vec<Rect> {
    let room = &input.room;
    let (w, h) = (item.width_mm, item.depth_mm);
    let mut result = Vec::new();

    let mut along_x = Vec::new();
    let mut x = WALL_MARGIN_MM;
    while x + w <= room.width_mm - WALL_MARGIN_MM {
        along_x.push(x);
        x += STEP_MM;
    }
    let mut along_y = Vec::new();
    let mut y = WALL_MARGIN_MM;
    while y + h <= room.depth_mm - WALL_MARGIN_MM {
        along_y.push(y);
        y += STEP_MM;
    }

    let north = along_x
        .iter()
        .map(|x| Rect {
            x: *x,
            y: WALL_MARGIN_MM,
            w,
            h,
            gap: item_gap(item, input),
        })
        .collect::<Vec<_>>();
    let south = along_x
        .iter()
        .map(|x| Rect {
            x: *x,
            y: room.depth_mm - WALL_MARGIN_MM - h,
            w,
            h,
            gap: item_gap(item, input),
        })
        .collect::<Vec<_>>();
    let west = along_y
        .iter()
        .map(|y| Rect {
            x: WALL_MARGIN_MM,
            y: *y,
            w,
            h,
            gap: item_gap(item, input),
        })
        .collect::<Vec<_>>();
    let east = along_y
        .iter()
        .map(|y| Rect {
            x: room.width_mm - WALL_MARGIN_MM - w,
            y: *y,
            w,
            h,
            gap: item_gap(item, input),
        })
        .collect::<Vec<_>>();

    if clockwise {
        result.extend(north);
        result.extend(east);
        result.extend(south);
        result.extend(west);
    } else {
        result.extend(west);
        result.extend(north);
        result.extend(east);
        result.extend(south);
    }
    result
}

fn candidates_center(item: &FurnitureInput, input: &LayoutInput) -> Vec<Rect> {
    let room = &input.room;
    let (w, h) = (item.width_mm, item.depth_mm);
    let cx = (room.width_mm - w) / 2;
    let cy = (room.depth_mm - h) / 2;
    let mut result = vec![Rect {
        x: cx,
        y: cy,
        w,
        h,
        gap: item_gap(item, input),
    }];
    result.extend(candidates_walls(item, input, true));
    result
}

fn candidates_grid(item: &FurnitureInput, input: &LayoutInput) -> Vec<Rect> {
    let room = &input.room;
    let (w, h) = (item.width_mm, item.depth_mm);
    let mut result = Vec::new();
    let mut x = WALL_MARGIN_MM;
    while x + w <= room.width_mm - WALL_MARGIN_MM {
        let mut y = WALL_MARGIN_MM;
        while y + h <= room.depth_mm - WALL_MARGIN_MM {
            result.push(Rect {
                x,
                y,
                w,
                h,
                gap: item_gap(item, input),
            });
            y += STEP_MM * 2;
        }
        x += STEP_MM * 2;
    }
    result.extend(candidates_walls(item, input, false));
    result
}

fn min_clearance(rects: &[Rect]) -> i64 {
    if rects.len() < 2 {
        return i64::MAX;
    }
    let mut best = i64::MAX;
    for (index, first) in rects.iter().enumerate() {
        for second in rects.iter().skip(index + 1) {
            let gap_x = (second.x - (first.x + first.w)).max(first.x - (second.x + second.w));
            let gap_y = (second.y - (first.y + first.h)).max(first.y - (second.y + second.h));
            let distance = gap_x.max(gap_y).max(0);
            best = best.min(distance);
        }
    }
    best
}

fn build_variant(
    id: &str,
    title: &str,
    description: &str,
    input: &LayoutInput,
    strategy: fn(&FurnitureInput, &LayoutInput) -> Vec<Rect>,
    rotated_first: bool,
) -> LayoutVariant {
    let zones = door_zones(input);
    let mut ordered: Vec<&FurnitureInput> = input.items.iter().collect();
    ordered.sort_by(|a, b| {
        b.priority
            .cmp(&a.priority)
            .then_with(|| (b.width_mm * b.depth_mm).cmp(&(a.width_mm * a.depth_mm)))
            .then_with(|| a.id.cmp(&b.id))
    });

    let mut placements = Vec::new();
    let mut rects: Vec<Rect> = Vec::new();
    let mut rejected = Vec::new();

    for item in ordered {
        if item.width_mm <= 0 || item.depth_mm <= 0 {
            rejected.push(RejectedItem {
                id: item.id.clone(),
                title: item.title.clone(),
                reason: "некорректные габариты: ожидаются положительные миллиметры".to_string(),
            });
            continue;
        }

        let mut orientations = vec![(item.width_mm, item.depth_mm, false)];
        if item.width_mm != item.depth_mm {
            orientations.push((item.depth_mm, item.width_mm, true));
        }
        if rotated_first {
            orientations.reverse();
        }

        let mut found = None;
        'outer: for (w, h, rotated) in orientations {
            let rotated_item = FurnitureInput {
                width_mm: w,
                depth_mm: h,
                ..item.clone()
            };
            for rect in strategy(&rotated_item, input) {
                if valid(rect, &rects, &zones, &input.room) {
                    found = Some((rect, rotated));
                    break 'outer;
                }
            }
        }

        match found {
            Some((rect, rotated)) => {
                placements.push(Placement {
                    id: item.id.clone(),
                    x: rect.x,
                    y: rect.y,
                    width_mm: rect.w,
                    depth_mm: rect.h,
                    rotated,
                });
                rects.push(rect);
            }
            None => {
                let reason = if item.width_mm > input.room.width_mm - 2 * WALL_MARGIN_MM
                    || item.depth_mm > input.room.depth_mm - 2 * WALL_MARGIN_MM
                {
                    "габарит предмета больше доступной части комнаты".to_string()
                } else {
                    format!(
                        "не хватает места с проходом {} мм и учётом дверей",
                        input.passage_mm
                    )
                };
                rejected.push(RejectedItem {
                    id: item.id.clone(),
                    title: item.title.clone(),
                    reason,
                });
            }
        }
    }

    let used_area_mm2 = rects.iter().map(|rect| rect.w * rect.h).sum();
    let clearance = min_clearance(&rects);
    LayoutVariant {
        id: id.to_string(),
        title: title.to_string(),
        description: description.to_string(),
        placements,
        rejected,
        used_area_mm2,
        min_clearance_mm: if clearance == i64::MAX { 0 } else { clearance },
    }
}

/// Детерминированная генерация нескольких вариантов расстановки.
/// Все размеры и координаты — миллиметры.
pub fn generate_layouts(input: &LayoutInput) -> LayoutResult {
    let mut warnings = Vec::new();
    if input.room.width_mm <= 0 || input.room.depth_mm <= 0 {
        return LayoutResult {
            variants: Vec::new(),
            warnings: vec!["размеры комнаты должны быть положительными".to_string()],
        };
    }
    if input.passage_mm < 0 {
        warnings.push("отрицательный проход заменён на 0".to_string());
    }

    let variants = vec![
        build_variant(
            "walls",
            "Вдоль стен",
            "Крупные предметы у стен, проход сохранён по центру",
            input,
            |item, ctx| candidates_walls(item, ctx, true),
            false,
        ),
        build_variant(
            "center",
            "Центр и периферия",
            "Основной предмет по центру, остальные вдоль стен",
            input,
            candidates_center,
            false,
        ),
        build_variant(
            "compact",
            "Компактно",
            "Плотная группировка с проверкой зазоров",
            input,
            candidates_grid,
            true,
        ),
    ];

    LayoutResult { variants, warnings }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input() -> LayoutInput {
        LayoutInput {
            room: RoomInput { width_mm: 5400, depth_mm: 4200, height_mm: 2700 },
            openings: vec![OpeningInput {
                side: "south".to_string(),
                offset_mm: 2000,
                width_mm: 900,
            }],
            items: vec![
                FurnitureInput {
                    id: "sofa".into(),
                    title: "Диван".into(),
                    width_mm: 2200,
                    depth_mm: 950,
                    owned: true,
                    priority: 3,
                    clearance_mm: None,
                },
                FurnitureInput {
                    id: "table".into(),
                    title: "Стол".into(),
                    width_mm: 1200,
                    depth_mm: 700,
                    owned: false,
                    priority: 2,
                    clearance_mm: None,
                },
            ],
            passage_mm: 900,
        }
    }

    #[test]
    fn places_items_inside_room() {
        let result = generate_layouts(&input());
        assert_eq!(result.variants.len(), 3);
        for variant in &result.variants {
            for placement in &variant.placements {
                let rect = Rect {
                    x: placement.x,
                    y: placement.y,
                    w: placement.width_mm,
                    h: placement.depth_mm,
                    gap: 0,
                };
                assert!(inside_room(rect, &input().room));
            }
        }
    }

    #[test]
    fn rejects_oversized_item() {
        let mut data = input();
        data.items.push(FurnitureInput {
            id: "huge".into(),
            title: "Шкаф".into(),
            width_mm: 6000,
            depth_mm: 600,
            owned: false,
            priority: 9,
            clearance_mm: None,
        });
        let result = generate_layouts(&data);
        assert!(result.variants.iter().all(|variant| variant.rejected.iter().any(|item| item.id == "huge")));
    }

    #[test]
    fn clearance_is_checked_per_pair() {
        let data = input();
        assert_eq!(item_gap(&data.items[0], &data), data.passage_mm);
        let mut small = data.items[1].clone();
        small.title = "Стул".into();
        assert_eq!(item_gap(&small, &data), 250);
        let mut explicit = small.clone();
        explicit.clearance_mm = Some(400);
        assert_eq!(item_gap(&explicit, &data), 400);

        let large = Rect {
            x: 0,
            y: 0,
            w: 1000,
            h: 500,
            gap: 900,
        };
        let small = Rect {
            x: 1100,
            y: 0,
            w: 400,
            h: 400,
            gap: 250,
        };
        let another_large = Rect {
            x: 1100,
            y: 0,
            w: 400,
            h: 400,
            gap: 900,
        };
        assert!(separated(large, small));
        assert!(!separated(large, another_large));
    }

    #[test]
    fn json_roundtrip_uses_camel_case() {
        let json = serde_json::to_string(&input()).unwrap();
        assert!(json.contains("widthMm"));
        let parsed: LayoutInput = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.room.width_mm, 5400);
    }
}
