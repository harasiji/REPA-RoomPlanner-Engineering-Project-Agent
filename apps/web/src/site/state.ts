import { useCallback, useEffect, useState } from "react";
import { createDefaultProject } from "./defaults";
import { emptyOffer } from "./types";
import type { ProjectState } from "./types";

const STORAGE_KEY = "repa.project.v1";

function load(): ProjectState {
  if (typeof localStorage === "undefined") return createDefaultProject();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return createDefaultProject();
    const parsed = JSON.parse(raw) as Partial<ProjectState>;
    const defaults = createDefaultProject();
    const offers: ProjectState["offers"] = {};
    for (const [id, offer] of Object.entries(parsed.offers ?? {})) {
      offers[id] = { ...emptyOffer(), ...offer };
    }
    return {
      ...defaults,
      ...parsed,
      room: { ...defaults.room, ...parsed.room },
      constraints: {
        ...defaults.constraints,
        ...parsed.constraints,
        service: { ...defaults.constraints.service, ...parsed.constraints?.service },
      },
      furniture: parsed.furniture ?? defaults.furniture,
      openings: parsed.openings ?? defaults.openings,
      selectedIds: parsed.selectedIds ?? defaults.selectedIds,
      shopOffers: parsed.shopOffers ?? defaults.shopOffers,
      offers,
      layouts: parsed.layouts ?? null,
      selectedVariantId: parsed.selectedVariantId ?? null,
    };
  } catch {
    return createDefaultProject();
  }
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
      setProject((current) => ({
        ...current,
        ...(typeof patch === "function" ? patch(current) : patch),
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const reset = useCallback(() => {
    setProject(createDefaultProject());
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { project, update, reset, saved };
}
