import { emptyOffer, MATERIAL_LABELS } from "./types";
import type { Constraints, FurnitureItem, OfferOverride, ProjectState } from "./types";

export function formatRub(value: number): string {
  return `${Math.round(value).toLocaleString("ru-RU")} ₽`;
}

export function formatCm(mm: number): string {
  return `${(mm / 10).toLocaleString("ru-RU")} см`;
}

export function formatMm(mm: number): string {
  return `${Math.round(mm).toLocaleString("ru-RU")} мм`;
}

export function roomAreaM2(room: { widthMm: number; depthMm: number }): number {
  return (room.widthMm * room.depthMm) / 1_000_000;
}

export function offerFor(project: ProjectState, item: FurnitureItem): OfferOverride {
  return project.offers[item.id] ?? emptyOffer();
}

export interface EstimateLine {
  item: FurnitureItem;
  priceRub: number;
  shop: string;
  url: string;
  availability: string;
  supplier: string;
  kpUrl: string;
  justification: string;
  offerId: string;
}

export function estimateLines(project: ProjectState): EstimateLine[] {
  return project.furniture
    .filter((item) => !item.owned && project.selectedIds.includes(item.id))
    .map((item) => {
      const offer = offerFor(project, item);
      return {
        item,
        priceRub: offer.priceRub,
        shop: offer.shop,
        url: offer.url,
        availability: offer.availability,
        supplier: offer.supplier,
        kpUrl: offer.kpUrl,
        justification: offer.justification,
        offerId: offer.offerId,
      };
    });
}

export function estimateTotals(project: ProjectState) {
  const lines = estimateLines(project);
  const total = lines.reduce((sum, line) => sum + line.priceRub, 0);
  const overBudget = Math.max(0, total - project.constraints.budgetRub);
  const overItemLimit = lines.filter(
    (line) => project.constraints.perItemLimitRub > 0 && line.priceRub > project.constraints.perItemLimitRub,
  );
  return { lines, total, overBudget, overItemLimit };
}

export function missingServiceFields(constraints: Constraints): string[] {
  if (constraints.acquisition !== "service") return [];
  const issues: string[] = [];
  const required: Array<[keyof Constraints["service"], string]> = [
    ["purpose", "назначение помещения"],
    ["responsible", "ответственный"],
    ["budgetArticle", "статья бюджета"],
    ["justification", "обоснование выбора"],
    ["kpUrl", "ссылка на КП"],
  ];
  for (const [key, label] of required) {
    if (constraints.service[key].trim() === "") issues.push(label);
  }
  return issues;
}

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function exportEstimateCsv(project: ProjectState): void {
  const { lines, total } = estimateTotals(project);
  const header = [
    "Наименование",
    "Ширина, мм",
    "Глубина, мм",
    "Высота, мм",
    "Материал",
    "Способ закупки",
    "Цена, ₽",
    "Магазин / продавец",
    "Ссылка",
    "Наличие",
    "Источник данных",
    "Обоснование",
  ];
  const rows = lines.map((line) =>
    [
      line.item.title,
      line.item.widthMm,
      line.item.depthMm,
      line.item.heightMm,
      MATERIAL_LABELS[project.constraints.material],
      project.constraints.acquisition,
      line.priceRub,
      line.shop,
      line.url,
      line.availability,
      line.item.source,
      line.justification,
    ]
      .map(csvCell)
      .join(";"),
  );
  rows.push(["", "", "", "", "", "ИТОГО", total, "", "", "", "", ""].map(csvCell).join(";"));
  download(`repa-smeta-${Date.now()}.csv`, `\uFEFF${header.map(csvCell).join(";")}\n${rows.join("\n")}`, "text/csv;charset=utf-8");
}

export function exportProjectJson(project: ProjectState): void {
  download(`repa-project-${Date.now()}.json`, JSON.stringify(project, null, 2), "application/json");
}
