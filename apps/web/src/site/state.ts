import { useCallback, useEffect, useState } from "react";
import { createDefaultProject } from "./defaults";
import { cartForProject } from "./room-set";
import { emptyOffer } from "./types";
import type { FurnitureItem, ProjectState, ShopOffer } from "./types";

const STORAGE_KEY = "repa.project.v2";
const LEGACY_KEY = "repa.project.v1";

/** Идентификаторы и названия старых демо-заглушек, которые больше не должны попадать в проект. */
const PLACEHOLDER_IDS = new Set([
  "sofa-madena",
  "table-ostrov",
  "offer-sofa-linia",
  "offer-sofa-compact",
  "offer-table-oak",
  "offer-shelf-metal",
  "offer-chair-ldsp",
]);
const PLACEHOLDER_TITLES = [
  "диван модена",
  "стол остров",
  "диван «линия»",
  "диван компактный",
  "стол из массива",
  "стеллаж металлический",
  "кресло лдсп",
];

function isPlaceholder(item: FurnitureItem | ShopOffer): boolean {
  const title = item.title.trim().toLowerCase();
  const fakeShop = "shop" in item && item.shop === "Мебельный магазин";
  return PLACEHOLDER_IDS.has(item.id) || fakeShop || PLACEHOLDER_TITLES.some((text) => title.includes(text));
}

function normalize(parsed: Partial<ProjectState>, defaults: ProjectState): ProjectState {
  const furniture = (parsed.furniture ?? defaults.furniture).filter((item) => !isPlaceholder(item));
  const ids = new Set(furniture.map((item) => item.id));
  const offers: ProjectState["offers"] = {};
  for (const [id, offer] of Object.entries(parsed.offers ?? {})) {
    if (ids.has(id)) offers[id] = { ...emptyOffer(), ...offer };
  }
  const shopOffers = (parsed.shopOffers ?? defaults.shopOffers).filter((offer) => !isPlaceholder(offer));

  const project: ProjectState = {
    ...defaults,
    ...parsed,
    room: { ...defaults.room, ...parsed.room },
    constraints: {
      ...defaults.constraints,
      ...parsed.constraints,
      service: { ...defaults.constraints.service, ...parsed.constraints?.service },
    },
    furniture,
    selectedIds: (parsed.selectedIds ?? defaults.selectedIds).filter((id) => ids.has(id)),
    shopOffers,
    offers,
    layouts: parsed.layouts ?? null,
    selectedVariantId: parsed.selectedVariantId ?? null,
    roomKind: parsed.roomKind ?? defaults.roomKind,
    autoFurnishedFor: parsed.autoFurnishedFor ?? defaults.autoFurnishedFor,
  };
  return cartForProject(project);
}

function readProject(): ProjectState | null {
  if (typeof localStorage === "undefined") return null;
  const defaults = createDefaultProject();
  for (const key of [STORAGE_KEY, LEGACY_KEY]) {
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    try {
      const project = normalize(JSON.parse(raw) as Partial<ProjectState>, defaults);
      if (key === LEGACY_KEY) localStorage.removeItem(LEGACY_KEY);
      return project;
    } catch {
      localStorage.removeItem(key);
    }
  }
  return null;
}

function load(): ProjectState {
  return readProject() ?? createDefaultProject();
}

export interface ProjectStore {
  project: ProjectState;
  update: (patch: Partial<ProjectState> | ((current: ProjectState) => Partial<ProjectState>)) => void;
  reset: () => void;
  saved: boolean;
}

export function useProject(): ProjectStore {
  const [project, setProject] = useState<ProjectState>(load);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    setSaved(false);
    const timer = window.setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setSaved(true);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [project]);

  const update = useCallback(
    (patch: Partial<ProjectState> | ((current: ProjectState) => Partial<ProjectState>)) => {
      setProject((current) => {
        const next: ProjectState = {
          ...current,
          ...(typeof patch === "function" ? patch(current) : patch),
          updatedAt: new Date().toISOString(),
        };
        return cartForProject(next);
      });
    },
    [],
  );

  const reset = useCallback(() => {
    localStorage.removeItem(LEGACY_KEY);
    setProject(createDefaultProject());
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { project, update, reset, saved };
}
