export type AcquisitionMode = "retail" | "used" | "service";
export type Material = "ldsp" | "solid" | "metal" | "mixed";
export type OpeningSide = "north" | "south" | "west" | "east";
export type DataSource = "manual" | "voice" | "scan" | "import";
export type RoomKind = "auto" | "bedroom" | "living" | "study" | "hallway";

export interface DimensionsMm {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface Opening {
  id: string;
  side: OpeningSide;
  offsetMm: number;
  widthMm: number;
  kind: "door" | "window" | "outlet";
}

export interface FurnitureItem {
  id: string;
  title: string;
  category: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  priceRub: number;
  owned: boolean;
  source: DataSource;
  verified: boolean;
  priority: number;
}

export interface ShopOffer {
  id: string;
  title: string;
  shop: string;
  priceRub: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  material: Material;
  url: string;
  availability: string;
  source: "catalog" | "import";
}

export interface OfferOverride {
  priceRub: number;
  shop: string;
  url: string;
  availability: string;
  supplier: string;
  kpUrl: string;
  justification: string;
  confirmed: boolean;
  offerId: string;
}

export function emptyOffer(): OfferOverride {
  return {
    priceRub: 0,
    shop: "",
    url: "",
    availability: "",
    supplier: "",
    kpUrl: "",
    justification: "",
    confirmed: false,
    offerId: "",
  };
}

export interface Constraints {
  budgetRub: number;
  perItemLimitRub: number;
  material: Material;
  acquisition: AcquisitionMode;
  passageMm: number;
  toleranceMm: number;
  service: {
    purpose: string;
    responsible: string;
    budgetArticle: string;
    justification: string;
    kpUrl: string;
  };
}

export interface Placement {
  id: string;
  x: number;
  y: number;
  widthMm: number;
  depthMm: number;
  rotated: boolean;
}

export interface RejectedItem {
  id: string;
  title: string;
  reason: string;
}

export interface LayoutVariant {
  id: string;
  title: string;
  description: string;
  placements: Placement[];
  rejected: RejectedItem[];
  usedAreaMm2: number;
  minClearanceMm: number;
}

export interface LayoutResult {
  variants: LayoutVariant[];
  warnings: string[];
}

export interface ProjectState {
  room: DimensionsMm;
  openings: Opening[];
  constraints: Constraints;
  furniture: FurnitureItem[];
  selectedIds: string[];
  offers: Record<string, OfferOverride>;
  shopOffers: ShopOffer[];
  layouts: LayoutResult | null;
  selectedVariantId: string | null;
  roomSource: DataSource;
  roomVerified: boolean;
  /** Тип комнаты для подбора комплекта: auto — определить по площади. */
  roomKind: RoomKind;
  /** Для каких размеров комнаты уже собран комплект мебели. */
  autoFurnishedFor: string;
  updatedAt: string;
}

export const ROOM_KIND_LABELS: Record<RoomKind, string> = {
  auto: "По площади",
  bedroom: "Спальня",
  living: "Гостиная",
  study: "Кабинет",
  hallway: "Прихожая",
};

export type SectionId =
  | "room"
  | "constraints"
  | "furniture"
  | "layout"
  | "procurement"
  | "estimate";

export const MATERIAL_LABELS: Record<Material, string> = {
  ldsp: "ЛДСП",
  solid: "Массив дерева",
  metal: "Металл",
  mixed: "Смешанный",
};

export const ACQUISITION_LABELS: Record<AcquisitionMode, string> = {
  retail: "Новая покупка",
  used: "Б/у объявления",
  service: "Служебная закупка",
};

export const SOURCE_LABELS: Record<DataSource, string> = {
  manual: "Ручной ввод",
  voice: "Голосовой ввод",
  scan: "Фото",
  import: "Импорт",
};
