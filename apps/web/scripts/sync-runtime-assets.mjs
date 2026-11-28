import { copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = fileURLToPath(new URL("../", import.meta.url));
const repoRoot = resolve(webRoot, "../..");
const catalogRoot = join(repoRoot, "models", "catalog");
const publicModels = join(webRoot, "public", "models");
const publicOrt = join(webRoot, "public", "ort");
const ortDist = join(webRoot, "node_modules", "onnxruntime-web", "dist");

function linkOrCopy(source, target) {
  mkdirSync(dirname(target), { recursive: true });
  if (existsSync(target)) rmSync(target);
  try {
    linkSync(source, target);
  } catch {
    copyFileSync(source, target);
  }
}

let linked = 0;

for (const task of readdirSync(catalogRoot, { withFileTypes: true })) {
  if (!task.isDirectory()) continue;
  const taskDir = join(catalogRoot, task.name);
  for (const model of readdirSync(taskDir, { withFileTypes: true })) {
    if (!model.isDirectory()) continue;
    const modelDir = join(taskDir, model.name);
    for (const version of readdirSync(modelDir, { withFileTypes: true })) {
      if (!version.isDirectory()) continue;
      const manifestPath = join(modelDir, version.name, "manifest.json");
      if (!existsSync(manifestPath)) continue;

      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (!manifest.artifact_path) continue;
      const source = join(repoRoot, manifest.artifact_path);
      const targetDir = join(publicModels, task.name, model.name, version.name);
      rmSync(targetDir, { recursive: true, force: true });

      if (!existsSync(source)) {
        console.warn(`ONNX-артефакт не найден: ${source}. Модель недоступна в UI.`);
        continue;
      }
      linkOrCopy(source, join(targetDir, "model.onnx"));
      linked += 1;

      if (manifest.data_sha256) {
        const dataPath = `${source}_data`;
        if (!existsSync(dataPath)) {
          console.warn(`Внешние данные ONNX не найдены: ${dataPath}. Модель недоступна в UI.`);
          rmSync(join(targetDir, "model.onnx"), { force: true });
          linked -= 1;
          continue;
        }
        linkOrCopy(dataPath, join(targetDir, "model.onnx_data"));
        linked += 1;
      }
    }
  }
}

mkdirSync(publicOrt, { recursive: true });
let ortFiles = 0;
for (const name of readdirSync(ortDist)) {
  if (!name.startsWith("ort-wasm")) continue;
  linkOrCopy(join(ortDist, name), join(publicOrt, name));
  ortFiles += 1;
}

console.log(`Локальные ресурсы синхронизированы: ONNX-файлов ${linked}, ORT-файлов ${ortFiles}.`);
