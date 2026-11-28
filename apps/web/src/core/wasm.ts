import init, {
  contract_version,
  fits_with_clearance,
  mm_to_cm,
  room_area_m2,
  room_area_mm2,
} from "../../generated/web-bridge/web_bridge";

let initPromise: Promise<void> | undefined;

/** Инициализация Rust/WASM выполняется один раз по требованию, не при старте UI. */
export function loadCore(): Promise<void> {
  if (initPromise === undefined) {
    const promise = init().then(() => undefined);
    initPromise = promise;
    return promise;
  }
  return initPromise;
}

export interface CoreProbe {
  contract: string;
  areaM2: number;
  areaMm2: bigint;
  widthCm: number;
  sofaFits: boolean;
}

/** Небольшая проверка, что вызовы действительно идут в Rust/WASM. */
export function probeCore(widthMm: bigint, depthMm: bigint): CoreProbe {
  return {
    contract: contract_version(),
    areaM2: room_area_m2(widthMm, depthMm),
    areaMm2: room_area_mm2(widthMm, depthMm),
    widthCm: mm_to_cm(widthMm),
    sofaFits: fits_with_clearance(widthMm, depthMm, 2200n, 950n, 600n),
  };
}
