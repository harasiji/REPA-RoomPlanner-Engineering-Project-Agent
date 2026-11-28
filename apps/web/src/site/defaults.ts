import type { Constraints, FurnitureItem, ProjectState, ShopOffer } from "./types";

export const DEFAULT_CONSTRAINTS: Constraints = {
  budgetRub: 0,
  perItemLimitRub: 0,
  material: "ldsp",
  acquisition: "retail",
  passageMm: 900,
  toleranceMm: 100,
  service: {
    purpose: "",
    responsible: "",
    budgetArticle: "",
    justification: "",
    kpUrl: "",
  },
};

export const DEFAULT_FURNITURE: FurnitureItem[] = [
  {
    id: "sofa-madena",
    title: "Диван Модена",
    category: "Диваны",
    widthMm: 2200,
    depthMm: 950,
    heightMm: 850,
    priceRub: 0,
    owned: true,
    source: "manual",
    verified: false,
    priority: 3,
  },
  {
    id: "table-ostrov",
    title: "Стол Остров",
    category: "Столы",
    widthMm: 1200,
    depthMm: 700,
    heightMm: 750,
    priceRub: 0,
    owned: true,
    source: "manual",
    verified: false,
    priority: 2,
  },
];

/**
 * Локальный каталог предложений. Цены и наличие равны 0 до ввода пользователем:
 * приложение не выдаёт выдуманные рыночные цены за актуальные.
 */
export const DEFAULT_SHOP_OFFERS: ShopOffer[] = [
  {
    id: "offer-sofa-linia",
    title: "Диван «Линия»",
    shop: "Мебельный магазин",
    priceRub: 0,
    widthMm: 2300,
    depthMm: 980,
    heightMm: 820,
    material: "ldsp",
    url: "",
    availability: "",
    source: "catalog",
  },
  {
    id: "offer-sofa-compact",
    title: "Диван компактный",
    shop: "Мебельный магазин",
    priceRub: 0,
    widthMm: 2000,
    depthMm: 900,
    heightMm: 850,
    material: "solid",
    url: "",
    availability: "",
    source: "catalog",
  },
  {
    id: "offer-table-oak",
    title: "Стол из массива",
    shop: "Мебельный магазин",
    priceRub: 0,
    widthMm: 1400,
    depthMm: 800,
    heightMm: 750,
    material: "solid",
    url: "",
    availability: "",
    source: "catalog",
  },
  {
    id: "offer-shelf-metal",
    title: "Стеллаж металлический",
    shop: "Мебельный магазин",
    priceRub: 0,
    widthMm: 1800,
    depthMm: 400,
    heightMm: 2000,
    material: "metal",
    url: "",
    availability: "",
    source: "catalog",
  },
  {
    id: "offer-chair-ldsp",
    title: "Кресло ЛДСП",
    shop: "Мебельный магазин",
    priceRub: 0,
    widthMm: 800,
    depthMm: 800,
    heightMm: 900,
    material: "ldsp",
    url: "",
    availability: "",
    source: "catalog",
  },
];

export function createDefaultProject(): ProjectState {
  return {
    room: { widthMm: 0, depthMm: 0, heightMm: 0 },
    openings: [],
    constraints: structuredClone(DEFAULT_CONSTRAINTS),
    furniture: structuredClone(DEFAULT_FURNITURE),
    selectedIds: [],
    offers: {},
    shopOffers: structuredClone(DEFAULT_SHOP_OFFERS),
    layouts: null,
    selectedVariantId: null,
    roomSource: "manual",
    roomVerified: false,
    updatedAt: new Date().toISOString(),
  };
}
