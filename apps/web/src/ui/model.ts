export type ScreenId =
  | "projects"
  | "measure"
  | "livingRoom"
  | "aiPlacement"
  | "catalog"
  | "estimate"
  | "dimensions"
  | "suggestions"
  | "models";

export interface NavProps {
  onNavigate: (screen: ScreenId) => void;
}

export interface DimensionsMm {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface FurnitureItem {
  id: string;
  title: string;
  category: string;
  priceRub: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  image: string;
}

/** Внутренняя геометрия хранится только в миллиметрах. */
export const SAMPLE_ROOM: DimensionsMm = {
  widthMm: 5400,
  depthMm: 4200,
  heightMm: 2700,
};

export const SAMPLE_FURNITURE: FurnitureItem[] = [
  {
    id: "sofa",
    title: "Диван Модена",
    category: "Диваны",
    priceRub: 89900,
    widthMm: 2200,
    depthMm: 950,
    heightMm: 850,
    image: "https://placehold.co/240x160/DDEAAB/172D23?text=%D0%94%D0%B8%D0%B2%D0%B0%D0%BD",
  },
  {
    id: "armchair",
    title: "Кресло Лима",
    category: "Кресла",
    priceRub: 34900,
    widthMm: 850,
    depthMm: 900,
    heightMm: 850,
    image: "https://placehold.co/240x160/DFE4DA/202D28?text=%D0%9A%D1%80%D0%B5%D1%81%D0%BB%D0%BE",
  },
  {
    id: "table",
    title: "Стол Остров",
    category: "Столы",
    priceRub: 27400,
    widthMm: 1200,
    depthMm: 700,
    heightMm: 750,
    image: "https://placehold.co/240x160/DFE4DA/202D28?text=%D0%A1%D1%82%D0%BE%D0%BB",
  },
  {
    id: "shelf",
    title: "Стеллаж Граф",
    category: "Хранение",
    priceRub: 41200,
    widthMm: 1800,
    depthMm: 350,
    heightMm: 2200,
    image: "https://placehold.co/240x160/DFE4DA/202D28?text=%D0%A1%D1%82%D0%B5%D0%BB%D0%BB%D0%B0%D0%B6",
  },
  {
    id: "tv-console",
    title: "Тумба Ниша",
    category: "Хранение",
    priceRub: 19800,
    widthMm: 1800,
    depthMm: 400,
    heightMm: 500,
    image: "https://placehold.co/240x160/DFE4DA/202D28?text=%D0%A2%D1%83%D0%BC%D0%B0",
  },
];

export const SELECTED_FURNITURE_IDS = ["sofa", "armchair", "table", "tv-console"];

export function formatCm(mm: number): string {
  return `${(mm / 10).toLocaleString("ru-RU")} см`;
}

export function formatMm(mm: number): string {
  return `${mm.toLocaleString("ru-RU")} мм`;
}

export function formatArea(room: DimensionsMm = SAMPLE_ROOM): string {
  const areaM2 = (room.widthMm * room.depthMm) / 1_000_000;
  return `${areaM2.toLocaleString("ru-RU", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} м²`;
}

export function formatRub(value: number): string {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export function selectedFurniture(): FurnitureItem[] {
  return SELECTED_FURNITURE_IDS.map(
    (id) => SAMPLE_FURNITURE.find((item) => item.id === id)!,
  );
}

export function totalRub(): number {
  return selectedFurniture().reduce((sum, item) => sum + item.priceRub, 0);
}
