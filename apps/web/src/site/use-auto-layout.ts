import { useEffect, useState } from "react";
import { generateLayouts } from "../core/wasm";
import { buildLayoutInput } from "./layout-contract";
import type { ProjectStore } from "./state";

export interface LayoutStatus {
  busy: boolean;
  error: string;
}

/** Расстановка пересчитывается в Rust/WASM при каждом изменении входа. */
export function useAutoLayout(store: ProjectStore): LayoutStatus {
  const { project, update } = store;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { room, openings, furniture, selectedIds, constraints } = project;

  const inputKey = JSON.stringify({
    room,
    openings,
    items: furniture.map((item) => ({
      id: item.id,
      widthMm: item.widthMm,
      depthMm: item.depthMm,
      owned: item.owned,
      priority: item.priority,
    })),
    selectedIds,
    passageMm: constraints.passageMm,
  });

  useEffect(() => {
    if (room.widthMm <= 0 || room.depthMm <= 0) {
      update({ layouts: null, selectedVariantId: null });
      setError("");
      return;
    }

    let cancelled = false;
    setBusy(true);
    setError("");
    const timer = window.setTimeout(() => {
      void generateLayouts(buildLayoutInput(
        room,
        openings,
        furniture,
        selectedIds,
        constraints.passageMm,
      )).then((result) => {
        if (cancelled) return;
        update({ layouts: result, selectedVariantId: result.variants[0]?.id ?? null });
      }).catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      }).finally(() => {
        if (!cancelled) setBusy(false);
      });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // inputKey объединяет все входные данные расстановки; отдельные поля не нужны.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey, update]);

  return { busy, error };
}
