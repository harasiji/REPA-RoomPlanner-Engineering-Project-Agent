import { useState } from "react";
import { loadCore, probeCore } from "../core/wasm";
import type { CoreProbe } from "../core/wasm";
import { MODEL_CATALOG } from "../models/catalog";
import { checkModel } from "../models/runtime";
import type { ModelCheckResult } from "../models/runtime";
import { PrimaryButton, PrototypeNote, ScreenHeader, SectionTitle } from "./kit";

export function ModelsScreen() {
  const [core, setCore] = useState<CoreProbe | null>(null);
  const [coreError, setCoreError] = useState("");
  const [results, setResults] = useState<ModelCheckResult[]>([]);
  const [busy, setBusy] = useState(false);

  async function verifyCore() {
    setCoreError("");
    try {
      await loadCore();
      setCore(probeCore(5400n, 4200n));
    } catch (error) {
      setCoreError(error instanceof Error ? error.message : String(error));
    }
  }

  async function verifyModels() {
    setBusy(true);
    setResults([]);
    for (const model of MODEL_CATALOG) {
      setResults((current) => [
        ...current,
        { id: model.id, ok: false, detail: "проверка…", inputs: [], outputs: [] },
      ]);
      const result = await checkModel(model);
      setResults((current) => current.map((item) => (item.id === model.id ? result : item)));
    }
    setBusy(false);
  }

  return (
    <div className="screen">
      <ScreenHeader title="Модели и ядро" subtitle="Проверка локальных артефактов" />

      <SectionTitle>Rust / WebAssembly</SectionTitle>
      <div className="model-result">
        {core === null ? (
          <p>Ядро не инициализировано.</p>
        ) : (
          <>
            <strong>{core.contract}</strong>
            <span>Площадь из Rust: {core.areaM2.toLocaleString("ru-RU")} м²</span>
            <span>{core.areaMm2.toString()} мм² · ширина {core.widthCm} см</span>
            <span>Диван с проходом 600 мм помещается: {core.sofaFits ? "да" : "нет"}</span>
          </>
        )}
        {coreError === "" ? null : <small className="model-result__error">{coreError}</small>}
      </div>
      <PrimaryButton onClick={verifyCore}>Проверить WASM-ядро</PrimaryButton>

      <SectionTitle>ONNX Runtime Web</SectionTitle>
      <p className="screen-note">
        Проверяются SHA-256 локальных весов и создание сессии. Inference не запускается —
        результаты моделей по-прежнему требуют калибровки.
      </p>
      <div className="stack">
        {MODEL_CATALOG.map((model) => {
          const result = results.find((item) => item.id === model.id);
          return (
            <article className="model-card" key={model.id}>
              <strong>{model.id}</strong>
              <span>
                {model.task} · opset {model.opset} · {model.license}
              </span>
              <small>вход: {model.input}</small>
              <small>выход: {model.output}</small>
              {result === undefined ? null : (
                <div className={`model-result${result.ok ? " model-result--ok" : " model-result--error"}`}>
                  <b>{result.ok ? "готова" : "ошибка"}</b>
                  <span>{result.detail}</span>
                  {result.inputs.length === 0 ? null : <small>входы: {result.inputs.join(", ")}</small>}
                  {result.outputs.length === 0 ? null : <small>выходы: {result.outputs.join(", ")}</small>}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <PrimaryButton onClick={verifyModels}>
        {busy ? "Проверка…" : "Проверить веса и сессии"}
      </PrimaryButton>
      <PrototypeNote />
    </div>
  );
}
