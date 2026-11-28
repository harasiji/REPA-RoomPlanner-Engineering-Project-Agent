import {
  catalogItemToFurniture,
  catalogItemToOffer,
  mergeCatalogOffers,
  offerOverrideFromShopOffer,
  stolplitCatalog,
} from "./catalog";
import type { CatalogItem } from "./catalog";
import { estimateLines, roomAreaM2 } from "./utils";
import type { DimensionsMm, FurnitureItem, OfferOverride, ProjectState, RoomKind } from "./types";

export type ConcreteRoomKind = Exclude<RoomKind, "auto">;

export interface RoomSet {
  kind: ConcreteRoomKind;
  items: FurnitureItem[];
  offers: Record<string, OfferOverride>;
}

interface Slot {
  category: string;
  targetWidthMm: number;
  targetDepthMm: number;
  maxWidthMm: number;
  maxDepthMm: number;
  pattern?: RegExp;
  exclude?: RegExp;
}

export function roomSetKey(room: DimensionsMm): string {
  return `${room.widthMm}x${room.depthMm}`;
}

/** Тип комнаты по площади и узкой стороне — используется, когда пользователь не выбрал его сам. */
export function inferRoomKind(room: DimensionsMm): ConcreteRoomKind {
  const area = roomAreaM2(room);
  const shortSide = Math.min(room.widthMm, room.depthMm);
  if (area < 7 || shortSide < 2400) return "hallway";
  if (area < 15) return "bedroom";
  return "living";
}

function modelKey(item: CatalogItem): string {
  return item.title.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function score(item: CatalogItem, slot: Slot): number {
  const widthError = Math.abs(item.widthMm - slot.targetWidthMm) / Math.max(1, slot.targetWidthMm);
  const depthError = Math.abs(item.depthMm - slot.targetDepthMm) / Math.max(1, slot.targetDepthMm);
  return widthError + depthError + item.priceRub / 1_000_000;
}

function pick(slot: Slot, usedIds: Set<string>, usedModels: Set<string>): CatalogItem | undefined {
  if (slot.maxWidthMm < 250 || slot.maxDepthMm < 200) return undefined;
  const pool = stolplitCatalog.items
    .filter((item) =>
      item.category === slot.category &&
      item.widthMm > 0 &&
      item.depthMm > 0 &&
      item.widthMm <= slot.maxWidthMm &&
      item.depthMm <= slot.maxDepthMm &&
      item.priceRub > 0 &&
      item.availability !== "Нет в наличии" &&
      (slot.pattern === undefined || slot.pattern.test(item.title)) &&
      (slot.exclude === undefined || !slot.exclude.test(item.title)) &&
      !usedIds.has(item.id) &&
      !usedModels.has(modelKey(item)),
    )
    .sort((left, right) => score(left, slot) - score(right, slot));
  return pool[0];
}

function slots(room: DimensionsMm, kind: ConcreteRoomKind): Slot[] {
  const w = room.widthMm;
  const d = room.depthMm;
  const wall = 700;
  const roomy = 900;
  switch (kind) {
    case "bedroom":
      return [
        { category: "Кровати", targetWidthMm: 1600, targetDepthMm: 2050, maxWidthMm: w - roomy, maxDepthMm: d - roomy },
        { category: "Шкафы", targetWidthMm: 1200, targetDepthMm: 600, maxWidthMm: w - wall, maxDepthMm: 700 },
        { category: "Тумбы", targetWidthMm: 600, targetDepthMm: 320, maxWidthMm: w - wall, maxDepthMm: 500 },
        { category: "Комоды", targetWidthMm: 620, targetDepthMm: 420, maxWidthMm: w - wall, maxDepthMm: 500 },
        { category: "Стулья", targetWidthMm: 490, targetDepthMm: 510, maxWidthMm: w - wall, maxDepthMm: 600 },
      ];
    case "living":
      return [
        { category: "Диваны", targetWidthMm: Math.min(1800, w - roomy), targetDepthMm: 900, maxWidthMm: w - roomy, maxDepthMm: d - roomy },
        { category: "Столы", pattern: /журнальный/i, targetWidthMm: 800, targetDepthMm: 600, maxWidthMm: w - roomy, maxDepthMm: d - roomy },
        { category: "Кресла", targetWidthMm: 740, targetDepthMm: 920, maxWidthMm: w - roomy, maxDepthMm: d - roomy },
        { category: "Тумбы", exclude: /обуви/i, targetWidthMm: 800, targetDepthMm: 320, maxWidthMm: w - roomy, maxDepthMm: 600 },
        { category: "Стеллажи", targetWidthMm: 1200, targetDepthMm: 360, maxWidthMm: w - roomy, maxDepthMm: 600 },
      ];
    case "study":
      return [
        { category: "Столы", pattern: /обеденный|сервировочный/i, targetWidthMm: 900, targetDepthMm: 600, maxWidthMm: w - roomy, maxDepthMm: d - roomy },
        { category: "Стулья", targetWidthMm: 490, targetDepthMm: 510, maxWidthMm: w - roomy, maxDepthMm: 600 },
        { category: "Стеллажи", targetWidthMm: 1200, targetDepthMm: 360, maxWidthMm: w - roomy, maxDepthMm: 600 },
        { category: "Шкафы", targetWidthMm: 1200, targetDepthMm: 600, maxWidthMm: w - roomy, maxDepthMm: 700 },
        { category: "Тумбы", targetWidthMm: 600, targetDepthMm: 320, maxWidthMm: w - roomy, maxDepthMm: 600 },
      ];
    case "hallway":
      return [
        { category: "Шкафы", targetWidthMm: 860, targetDepthMm: 600, maxWidthMm: w - wall, maxDepthMm: 700 },
        { category: "Тумбы", pattern: /обуви/i, targetWidthMm: 590, targetDepthMm: 260, maxWidthMm: w - wall, maxDepthMm: 450 },
        { category: "Комоды", targetWidthMm: 620, targetDepthMm: 420, maxWidthMm: w - wall, maxDepthMm: 500 },
        { category: "Пуфы и банкетки", targetWidthMm: 400, targetDepthMm: 300, maxWidthMm: w - wall, maxDepthMm: 500 },
      ];
  }
}

function slotLimit(room: DimensionsMm): number {
  const area = roomAreaM2(room);
  if (area < 6) return 2;
  if (area < 10) return 3;
  if (area < 16) return 4;
  return 5;
}

/** Подбирает реальные карточки каталога под размеры комнаты. */
export function buildRoomSet(room: DimensionsMm, requestedKind: RoomKind = "auto"): RoomSet {
  const kind = requestedKind === "auto" ? inferRoomKind(room) : requestedKind;
  const usedIds = new Set<string>();
  const usedModels = new Set<string>();
  const items: FurnitureItem[] = [];
  const offers: Record<string, OfferOverride> = {};

  for (const slot of slots(room, kind)) {
    if (items.length >= slotLimit(room)) break;
    const chosen = pick(slot, usedIds, usedModels);
    if (chosen === undefined) continue;
    usedIds.add(chosen.id);
    usedModels.add(modelKey(chosen));
    const item = catalogItemToFurniture(chosen);
    item.id = `set-${chosen.id}`;
    item.priority = 1;
    items.push(item);
    offers[item.id] = offerOverrideFromShopOffer(catalogItemToOffer(chosen));
  }

  return { kind, items, offers };
}

/** Заменяет ранее сгенерированный комплект, сохраняя добавленное пользователем. */
export function applyRoomSet(project: ProjectState, set: RoomSet): Partial<ProjectState> {
  const oldGeneratedIds = new Set(
    project.furniture.filter((item) => item.id.startsWith("set-")).map((item) => item.id),
  );
  const offers = { ...project.offers };
  for (const id of oldGeneratedIds) delete offers[id];

  const furniture = [
    ...project.furniture.filter((item) => !item.id.startsWith("set-")),
    ...set.items,
  ];
  const selectedIds = [
    ...new Set([
      ...project.selectedIds.filter((id) => !oldGeneratedIds.has(id)),
      ...set.items.map((item) => item.id),
    ]),
  ];

  return {
    furniture,
    selectedIds,
    offers: { ...offers, ...set.offers },
    shopOffers: mergeCatalogOffers(project.shopOffers),
    autoFurnishedFor: roomSetKey(project.room),
  };
}

/** Смета автоматически подбирает реальное предложение, если пользователь его не заменил. */
export function cartForProject(project: ProjectState): ProjectState {
  const shopOffers = mergeCatalogOffers(project.shopOffers);
  const byId = new Map(shopOffers.map((offer) => [offer.id, offer]));
  const offers = { ...project.offers };
  let changed = shopOffers.length !== project.shopOffers.length;

  const purchasable = project.furniture.filter(
    (item) => !item.owned && project.selectedIds.includes(item.id),
  );
  for (const item of purchasable) {
    const current = offers[item.id];
    const alreadyChosen = current !== undefined && (current.offerId !== "" || current.confirmed);
    if (alreadyChosen) continue;
    const exact = byId.get(item.id.replace(/^(?:catalog|set)-/, ""));
    const offer = exact ?? bestOfferFor(item, shopOffers);
    if (offer === undefined) continue;
    offers[item.id] = {
      ...offerOverrideFromShopOffer(offer),
      priceRub: current?.priceRub > 0 ? current.priceRub : offer.priceRub,
      shop: current?.shop !== "" && current?.shop !== undefined ? current.shop : offer.shop,
      url: current?.url !== "" && current?.url !== undefined ? current.url : offer.url,
      availability: current?.availability !== "" && current?.availability !== undefined ? current.availability : offer.availability,
      supplier: current?.supplier ?? "",
      kpUrl: current?.kpUrl ?? "",
      justification: current?.justification ?? "",
      confirmed: false,
      offerId: offer.id,
    };
    changed = true;
  }

  if (!changed) return project;
  return { ...project, shopOffers, offers };
}

function bestOfferFor(item: FurnitureItem, offers: ReturnType<typeof mergeCatalogOffers>) {
  const words = item.title
    .replace(/\([^)]*\)/g, " ")
    .split(/\s+/)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length > 3);
  let best: (typeof offers)[number] | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const offer of offers) {
    if (offer.priceRub <= 0) continue;
    const widthError = item.widthMm > 0 && offer.widthMm > 0
      ? Math.abs(offer.widthMm - item.widthMm) / Math.max(item.widthMm, 1)
      : 1;
    const depthError = item.depthMm > 0 && offer.depthMm > 0
      ? Math.abs(offer.depthMm - item.depthMm) / Math.max(item.depthMm, 1)
      : 1;
    const title = offer.title.toLowerCase();
    const overlap = words.filter((word) => title.includes(word)).length / Math.max(1, words.length);
    const score = widthError + depthError - overlap * 0.5 + offer.priceRub / 1_000_000;
    if (score < bestScore) {
      bestScore = score;
      best = offer;
    }
  }
  return best;
}

/** Сколько позиций реально ушло в смету — для подсказки в интерфейсе. */
export function cartLineCount(project: ProjectState): number {
  return estimateLines(project).length;
}
