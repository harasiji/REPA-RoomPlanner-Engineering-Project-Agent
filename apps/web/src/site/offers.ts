import { MATERIAL_LABELS } from "./types";
import type { FurnitureItem, Material, ShopOffer } from "./types";

export interface OfferMatch {
  compatible: boolean;
  issues: string[];
}

function number(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string") return 0;
  const cleaned = value.replace(/[^\d.,-]/g, "").replace(/\s/g, "").replace(",", ".");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function material(value: unknown): Material {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("массив") || text.includes("дуб") || text.includes("сосн")) return "solid";
  if (text.includes("металл") || text.includes("сталь")) return "metal";
  if (text.includes("смеш")) return "mixed";
  if (text.includes("лдсп") || text.includes("дсп")) return "ldsp";
  return "mixed";
}

function pick(row: Record<string, string>, names: string[]): string {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined && value.trim() !== "") return value.trim();
  }
  return "";
}

function toMillimeters(value: unknown): number {
  const raw = number(value);
  if (raw === 0) return 0;
  const text = String(value ?? "").toLowerCase();
  if (text.includes("см")) return Math.round(raw * 10);
  if (text.includes("м") && !text.includes("мм") && !text.includes("см")) return Math.round(raw * 1000);
  return Math.round(raw);
}

function fromRow(row: Record<string, string>, index: number): ShopOffer {
  return {
    id: pick(row, ["id", "id объявления"]) || `import-${Date.now()}-${index}`,
    title: pick(row, ["название", "title", "товар", "мебель", "name"]) || `Объявление ${index + 1}`,
    shop: pick(row, ["магазин", "продавец", "shop", "seller", "источник"]),
    priceRub: number(pick(row, ["цена", "price", "стоимость"])),
    widthMm: toMillimeters(pick(row, ["ширина", "width", "ш"])),
    depthMm: toMillimeters(pick(row, ["глубина", "depth", "г"])),
    heightMm: toMillimeters(pick(row, ["высота", "height", "в"])),
    material: material(pick(row, ["материал", "material"])),
    url: pick(row, ["ссылка", "url", "link"]),
    availability: pick(row, ["наличие", "availability"]),
    source: "import",
  };
}

function parseDelimited(text: string, separator: string): ShopOffer[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(separator).map((cell) => cell.trim().toLowerCase().replace(/^\uFEFF/, ""));
  return lines.slice(1).map((line, index) => {
    const cells = line.split(separator);
    const row: Record<string, string> = {};
    headers.forEach((header, position) => {
      row[header] = (cells[position] ?? "").trim();
    });
    return fromRow(row, index);
  });
}

/** Импорт объявлений из CSV (;, , или TAB) либо JSON-массива. */
export function parseOffers(text: string): { offers: ShopOffer[]; errors: string[] } {
  const trimmed = text.trim();
  if (trimmed === "") return { offers: [], errors: ["Файл пуст"] };

  if (trimmed.startsWith("[")) {
    try {
      const rows = JSON.parse(trimmed) as Array<Record<string, unknown>>;
      const offers = rows.map((row, index) => {
        const normalized: Record<string, string> = {};
        for (const [key, value] of Object.entries(row)) normalized[key.toLowerCase()] = String(value ?? "");
        return fromRow(normalized, index);
      });
      return { offers, errors: [] };
    } catch {
      return { offers: [], errors: ["Не удалось разобрать JSON"] };
    }
  }

  const separator = trimmed.includes(";") ? ";" : trimmed.includes("\t") ? "\t" : ",";
  try {
    return { offers: parseDelimited(trimmed, separator), errors: [] };
  } catch {
    return { offers: [], errors: ["Не удалось разобрать CSV"] };
  }
}

export function matchOffer(
  offer: ShopOffer,
  item: FurnitureItem,
  selectedMaterial: Material,
  toleranceMm: number,
  perItemLimitRub: number,
): OfferMatch {
  const issues: string[] = [];
  const tolerance = Math.max(0, toleranceMm);

  if (offer.widthMm === 0) issues.push("ширина не указана");
  else if (item.widthMm === 0) issues.push("ширина мебели не указана");
  else if (Math.abs(offer.widthMm - item.widthMm) > tolerance) {
    issues.push(`ширина ${offer.widthMm} мм вместо ${item.widthMm} мм`);
  }

  if (offer.depthMm === 0) issues.push("глубина не указана");
  else if (item.depthMm === 0) issues.push("глубина мебели не указана");
  else if (Math.abs(offer.depthMm - item.depthMm) > tolerance) {
    issues.push(`глубина ${offer.depthMm} мм вместо ${item.depthMm} мм`);
  }

  if (offer.material !== selectedMaterial) {
    issues.push(`материал ${MATERIAL_LABELS[offer.material]} вместо ${MATERIAL_LABELS[selectedMaterial]}`);
  }

  if (perItemLimitRub > 0 && offer.priceRub > perItemLimitRub) {
    issues.push(`цена выше лимита на позицию`);
  }

  return { compatible: issues.length === 0, issues };
}
