import type { DimensionsMm, FurnitureItem, LayoutResult, Opening } from "./types";

export interface LayoutInput {
  room: DimensionsMm;
  openings: Array<{ side: Opening["side"]; offsetMm: number; widthMm: number }>;
  items: Array<{
    id: string;
    title: string;
    widthMm: number;
    depthMm: number;
    owned: boolean;
    priority: number;
  }>;
  passageMm: number;
}

export function buildLayoutInput(
  room: DimensionsMm,
  openings: Opening[],
  furniture: FurnitureItem[],
  selectedIds: string[],
  passageMm: number,
): LayoutInput {
  return {
    room,
    openings: openings.map(({ side, offsetMm, widthMm }) => ({ side, offsetMm, widthMm })),
    items: furniture
      .filter((item) => item.owned || selectedIds.includes(item.id))
      .map(({ id, title, widthMm, depthMm, owned, priority }) => ({
        id,
        title,
        widthMm,
        depthMm,
        owned,
        priority,
      })),
    passageMm,
  };
}

export type { LayoutResult };
