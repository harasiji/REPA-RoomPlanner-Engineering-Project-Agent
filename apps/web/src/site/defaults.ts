import { mergeCatalogOffers } from "./catalog";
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

/** Новый проект начинается пустым: размеры задаёт пользователь, а не пример «на глаз». */
export const DEFAULT_FURNITURE: FurnitureItem[] = [];

/**
 * Каталог предложений состоит только из реальных карточек, собранных
 * scripts/parse-stolplit.mjs. Выдуманных цен и заглушек больше нет.
 */
export const DEFAULT_SHOP_OFFERS: ShopOffer[] = mergeCatalogOffers([]);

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
    roomKind: "auto",
    autoFurnishedFor: "",
    updatedAt: new Date().toISOString(),
  };
}
