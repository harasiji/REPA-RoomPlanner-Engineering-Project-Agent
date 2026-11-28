import rawCatalog from "./catalogs/stolplit.json";
import { emptyOffer } from "./types";
import type { FurnitureItem, Material, OfferOverride, ShopOffer } from "./types";

export interface CatalogItem {
  id: string;
  sku: string;
  title: string;
  category: string;
  shop: string;
  priceRub: number;
  currency: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  material: Material;
  materialRaw: string;
  url: string;
  availability: string;
  parsedAt: string;
}

export interface CatalogSnapshot {
  shop: string;
  source: string;
  parsedAt: string;
  count: number;
  items: CatalogItem[];
}

/** Снимок реальных карточек Столплита, созданный scripts/parse-stolplit.mjs. */
export const stolplitCatalog = rawCatalog as CatalogSnapshot;

export function catalogItemToOffer(item: CatalogItem): ShopOffer {
  return {
    id: item.id,
    title: item.title,
    shop: item.shop,
    priceRub: item.priceRub,
    widthMm: item.widthMm,
    depthMm: item.depthMm,
    heightMm: item.heightMm,
    material: item.material,
    url: item.url,
    availability: item.availability,
    source: "catalog",
  };
}

export function catalogItemToFurniture(item: CatalogItem): FurnitureItem {
  return {
    id: `catalog-${item.id}`,
    title: item.title,
    category: item.category,
    widthMm: item.widthMm,
    depthMm: item.depthMm,
    heightMm: item.heightMm,
    priceRub: item.priceRub,
    owned: false,
    source: "import",
    verified: true,
    priority: 2,
  };
}

/** Добавляет реальные предложения, не перетирая вручную назначенные цены и ссылки. */
export function mergeCatalogOffers(existing: ShopOffer[]): ShopOffer[] {
  const catalogOffers = stolplitCatalog.items.map(catalogItemToOffer);
  const byId = new Map(existing.map((offer) => [offer.id, offer]));
  for (const offer of catalogOffers) {
    if (!byId.has(offer.id)) byId.set(offer.id, offer);
  }
  return [...byId.values()];
}

export function offerOverrideFromShopOffer(offer: ShopOffer): OfferOverride {
  return {
    ...emptyOffer(),
    priceRub: offer.priceRub,
    shop: offer.shop,
    url: offer.url,
    availability: offer.availability,
    offerId: offer.id,
  };
}

/** Идентификатор предложения каталога по идентификатору позиции мебели. */
export function catalogOfferIdForFurniture(item: FurnitureItem): string {
  return item.id.replace(/^(?:catalog|set)-/, "");
}
