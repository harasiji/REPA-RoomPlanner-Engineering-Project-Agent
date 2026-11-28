import * as ort from "onnxruntime-web";
import type { ModelDescriptor } from "./catalog";

// Локальные wasm-файлы ORT копируются в public/ort сценарием models:sync.
ort.env.wasm.wasmPaths = "/ort/";
ort.env.wasm.numThreads = 1; // без COOP/COEP и SharedArrayBuffer
ort.env.wasm.simd = true;
ort.env.logLevel = "error";

export interface ModelCheckResult {
  id: string;
  ok: boolean;
  detail: string;
  inputs: string[];
  outputs: string[];
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function fetchVerified(url: string, expected: string): Promise<ArrayBuffer> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`не удалось скачать ${url}: HTTP ${response.status}`);
  }
  const bytes = await response.arrayBuffer();
  const actual = toHex(await crypto.subtle.digest("SHA-256", bytes));
  if (actual !== expected) {
    throw new Error(`SHA-256 не совпал: ожидался ${expected}, получен ${actual}`);
  }
  return bytes;
}

/** Проверка артефакта и создание сессии. Inference не запускается. */
export async function checkModel(model: ModelDescriptor): Promise<ModelCheckResult> {
  try {
    const modelBytes = await fetchVerified(model.url, model.sha256);
    let externalData: ort.InferenceSession.SessionOptions["externalData"] | undefined;

    if (model.dataSha256 !== undefined) {
      // ONNX Runtime Web не читает внешние файлы по относительному пути из FETCH;
      // данные монтируются в WASI-ФС явно через sessionOptions.externalData.
      const dataBytes = await fetchVerified(`${model.url}_data`, model.dataSha256);
      externalData = [{ path: "model.onnx_data", data: dataBytes }];
    }

    const session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
      externalData,
    });
    const inputs = [...session.inputNames];
    const outputs = [...session.outputNames];
    session.release();

    return {
      id: model.id,
      ok: true,
      detail: `ONNX-сессия создана, opset ${model.opset}, лицензия ${model.license}`,
      inputs,
      outputs,
    };
  } catch (error) {
    return {
      id: model.id,
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
      inputs: [],
      outputs: [],
    };
  }
}
