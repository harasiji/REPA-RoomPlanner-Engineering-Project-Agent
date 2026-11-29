import * as ort from "onnxruntime-web";
import { MODEL_CATALOG } from "./catalog";
import { fetchVerified } from "./runtime";

// Те же настройки, что и для проверки сессий: один поток, локальные wasm-файлы ORT.
ort.env.wasm.wasmPaths = "/ort/";
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
ort.env.logLevel = "error";

const INPUT_SIZE = 640;
const DEPTH_SIZE = 640;
const MASK_COEFFICIENTS = 32;
const FURNITURE_CLASSES: Record<number, string> = {
  13: "Скамейка",
  28: "Чемодан",
  56: "Стул",
  57: "Диван",
  58: "Растение",
  59: "Кровать",
  60: "Стол",
  62: "Телевизор",
  63: "Ноутбук",
  69: "Плита",
  71: "Раковина",
  72: "Холодильник",
  73: "Книга",
};

export interface Detection {
  label: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RecognitionResult {
  imageWidth: number;
  imageHeight: number;
  detections: Detection[];
}

let detectionSession: ort.InferenceSession | null = null;

async function detectionModel() {
  const descriptor = MODEL_CATALOG.find((model) => model.id === "yolo11n-seg");
  if (descriptor === undefined) throw new Error("Модель распознавания не найдена в каталоге");
  return descriptor;
}

async function loadDetectionSession(): Promise<ort.InferenceSession> {
  if (detectionSession === null) {
    const model = await detectionModel();
    const bytes = await fetchVerified(model.url, model.sha256);
    detectionSession = await ort.InferenceSession.create(bytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
  }
  return detectionSession;
}

interface PreparedImage {
  pixels: Float32Array;
  width: number;
  height: number;
  scale: number;
  padX: number;
  padY: number;
}

/** Letterbox в квадрат: RGB, normalised /255, layout NCHW. */
async function prepareImage(blob: Blob, size = INPUT_SIZE): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(blob);
  const imageWidth = bitmap.width;
  const imageHeight = bitmap.height;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas 2D недоступен");

  context.fillStyle = "rgb(114, 114, 114)";
  context.fillRect(0, 0, size, size);
  const scale = Math.min(size / imageWidth, size / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const padX = (size - drawWidth) / 2;
  const padY = (size - drawHeight) / 2;
  context.drawImage(bitmap, padX, padY, drawWidth, drawHeight);
  bitmap.close();

  const rgba = context.getImageData(0, 0, size, size).data;
  const pixels = new Float32Array(3 * size * size);
  const planeSize = size * size;
  for (let index = 0; index < planeSize; index += 1) {
    const source = index * 4;
    pixels[index] = rgba[source]! / 255;
    pixels[planeSize + index] = rgba[source + 1]! / 255;
    pixels[2 * planeSize + index] = rgba[source + 2]! / 255;
  }
  return { pixels, width: imageWidth, height: imageHeight, scale, padX, padY };
}

function iou(a: Detection, b: Detection): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.width * a.height + b.width * b.height - intersection;
  return union === 0 ? 0 : intersection / union;
}

function decodeOutput(output: ort.Tensor, prepared: PreparedImage): Detection[] {
  const [rows, proposals] = [output.dims[1], output.dims[2]];
  if (rows === undefined || proposals === undefined || output.data instanceof BigInt64Array) {
    return [];
  }
  const data = output.data as Float32Array;
  // YOLO11-seg: [cx, cy, w, h, 80 class scores, 32 mask coefficients].
  const classes = rows - 4 - MASK_COEFFICIENTS;
  if (classes <= 0) return [];

  const candidates: Detection[] = [];
  for (let index = 0; index < proposals; index += 1) {
    const cx = data[index]!;
    const cy = data[proposals + index]!;
    const width = data[2 * proposals + index]!;
    const height = data[3 * proposals + index]!;

    let bestClass = 0;
    let bestScore = 0;
    for (let classIndex = 0; classIndex < classes; classIndex += 1) {
      const score = data[(4 + classIndex) * proposals + index]!;
      if (score > bestScore) {
        bestScore = score;
        bestClass = classIndex;
      }
    }
    const label = FURNITURE_CLASSES[bestClass];
    const confidence = bestScore;
    if (label === undefined || confidence < 0.25) continue;

    const boxX = (cx - width / 2 - prepared.padX) / prepared.scale;
    const boxY = (cy - height / 2 - prepared.padY) / prepared.scale;
    const boxWidth = width / prepared.scale;
    const boxHeight = height / prepared.scale;
    if (boxWidth <= 0 || boxHeight <= 0) continue;
    candidates.push({
      label,
      confidence,
      x: Math.max(0, boxX),
      y: Math.max(0, boxY),
      width: Math.min(boxWidth, prepared.width - Math.max(0, boxX)),
      height: Math.min(boxHeight, prepared.height - Math.max(0, boxY)),
    });
  }

  candidates.sort((a, b) => b.confidence - a.confidence);
  const selected: Detection[] = [];
  for (const candidate of candidates) {
    if (selected.every((item) => iou(item, candidate) < 0.45)) selected.push(candidate);
  }
  return selected;
}

/** Реальный вывод yolo11n-seg: детекты мебели с координатами в пикселях исходного фото. */
export async function recognizeFurniture(blob: Blob): Promise<RecognitionResult> {
  const prepared = await prepareImage(blob);
  const session = await loadDetectionSession();
  const tensor = new ort.Tensor("float32", prepared.pixels, [1, 3, INPUT_SIZE, INPUT_SIZE]);
  const outputs = await session.run({ input: tensor });
  const output = outputs.output ?? outputs[Object.keys(outputs)[0]!];
  if (output === undefined) throw new Error("Модель не вернула выходной тензор");
  return {
    imageWidth: prepared.width,
    imageHeight: prepared.height,
    detections: decodeOutput(output, prepared),
  };
}

export interface DepthQuality {
  /** Отношение стандартного отклонения глубины внутри рамки к среднему значению. */
  spread: number;
  /** false означает, что предмет снят под углом или перекрыт — пропорции ненадёжны. */
  stable: boolean;
}

let depthSession: ort.InferenceSession | null = null;

async function loadDepthSession(): Promise<ort.InferenceSession> {
  if (depthSession === null) {
    const model = MODEL_CATALOG.find((item) => item.id === "depth-anything-v2-small");
    if (model === undefined) throw new Error("Модель глубины не найдена в каталоге");
    const modelBytes = await fetchVerified(model.url, model.sha256);
    const dataBytes = model.dataSha256 === undefined
      ? undefined
      : await fetchVerified(`${model.url}_data`, model.dataSha256);
    depthSession = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
      externalData: dataBytes === undefined
        ? undefined
        : [{ path: "model.onnx_data", data: dataBytes }],
    });
  }
  return depthSession;
}

/**
 * Depth Anything V2 используется как проверка качества снимка, а не как измеритель:
 * абсолютные метры модель не даёт. Сильный разброс глубины внутри рамки означает,
 * что размер по пропорции пикселей будет неточным.
 */
export async function checkDepthQuality(blob: Blob, detections: Detection[]): Promise<DepthQuality[]> {
  if (detections.length === 0) return [];
  const prepared = await prepareImage(blob, DEPTH_SIZE);
  const session = await loadDepthSession();
  const tensor = new ort.Tensor("float32", prepared.pixels, [1, 3, DEPTH_SIZE, DEPTH_SIZE]);
  const outputs = await session.run({ pixel_values: tensor });
  const depth = outputs.predicted_depth ?? outputs[Object.keys(outputs)[0]!];
  if (depth === undefined || depth.data instanceof BigInt64Array) throw new Error("Модель глубины не вернула тензор");
  const values = depth.data as Float32Array;
  const height = depth.dims[2] ?? DEPTH_SIZE;
  const width = depth.dims[3] ?? DEPTH_SIZE;

  // Depth Anything V2 может вернуть карту меньшего размера, чем вход (640 → 630).
  const mapX = width / DEPTH_SIZE;
  const mapY = height / DEPTH_SIZE;

  return detections.map((detection) => {
    const x0 = Math.max(0, Math.min(width - 1, Math.round((detection.x * prepared.scale + prepared.padX) * mapX)));
    const y0 = Math.max(0, Math.min(height - 1, Math.round((detection.y * prepared.scale + prepared.padY) * mapY)));
    const x1 = Math.max(x0 + 1, Math.min(width, Math.round(((detection.x + detection.width) * prepared.scale + prepared.padX) * mapX)));
    const y1 = Math.max(y0 + 1, Math.min(height, Math.round(((detection.y + detection.height) * prepared.scale + prepared.padY) * mapY)));
    const samples: number[] = [];
    for (let row = y0; row < y1; row += Math.max(1, Math.floor((y1 - y0) / 12))) {
      for (let column = x0; column < x1; column += Math.max(1, Math.floor((x1 - x0) / 12))) {
        const value = values[row * width + column];
        if (value !== undefined && Number.isFinite(value)) samples.push(value);
      }
    }
    if (samples.length === 0) return { spread: 0, stable: false };
    const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const variance = samples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / samples.length;
    const spread = mean === 0 ? 0 : Math.sqrt(variance) / mean;
    return { spread, stable: spread <= 0.18 };
  });
}

const ROOM_SIZE = 128;

export interface RoomEstimate {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

let roomSession: ort.InferenceSession | null = null;

async function loadRoomSession(): Promise<ort.InferenceSession> {
  if (roomSession === null) {
    const model = MODEL_CATALOG.find((item) => item.id === "room-size-arkit");
    if (model === undefined) throw new Error("Модель размеров комнаты не найдена в каталоге");
    const bytes = await fetchVerified(model.url, model.sha256);
    roomSession = await ort.InferenceSession.create(bytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
  }
  return roomSession;
}

interface PreparedRoomImage {
  pixels640: Float32Array;
  pixels128: Float32Array;
  padX: number;
  padY: number;
  drawWidth: number;
  drawHeight: number;
}

function toNchw(rgba: Uint8ClampedArray, size: number): Float32Array {
  const pixels = new Float32Array(3 * size * size);
  const plane = size * size;
  for (let index = 0; index < plane; index += 1) {
    const source = index * 4;
    pixels[index] = rgba[source]! / 255;
    pixels[plane + index] = rgba[source + 1]! / 255;
    pixels[2 * plane + index] = rgba[source + 2]! / 255;
  }
  return pixels;
}

async function prepareRoomImage(blob: Blob): Promise<PreparedRoomImage> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas 2D недоступен");
  context.fillStyle = "rgb(114, 114, 114)";
  context.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  const scale = Math.min(INPUT_SIZE / bitmap.width, INPUT_SIZE / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  const padX = (INPUT_SIZE - drawWidth) / 2;
  const padY = (INPUT_SIZE - drawHeight) / 2;
  context.drawImage(bitmap, padX, padY, drawWidth, drawHeight);
  bitmap.close();

  const small = document.createElement("canvas");
  small.width = ROOM_SIZE;
  small.height = ROOM_SIZE;
  const smallContext = small.getContext("2d", { willReadFrequently: true });
  if (smallContext === null) throw new Error("Canvas 2D недоступен");
  smallContext.drawImage(canvas, 0, 0, ROOM_SIZE, ROOM_SIZE);
  return {
    pixels640: toNchw(context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data, INPUT_SIZE),
    pixels128: toNchw(smallContext.getImageData(0, 0, ROOM_SIZE, ROOM_SIZE).data, ROOM_SIZE),
    padX,
    padY,
    drawWidth,
    drawHeight,
  };
}

function percentile(values: Float32Array, fraction: number): number {
  const sorted = Array.from(values).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.floor(fraction * (sorted.length - 1)));
  return sorted[index] ?? 0;
}

/**
 * Оценка габаритов комнаты по одному фото. Depth Anything V2 даёт относительную
 * глубину, поэтому результат регрессора — гипотеза до подтверждения пользователем.
 */
export async function estimateRoomDimensions(blob: Blob): Promise<RoomEstimate> {
  const prepared = await prepareRoomImage(blob);
  const depthModel = await loadDepthSession();
  const depthOutput = await depthModel.run({
    pixel_values: new ort.Tensor("float32", prepared.pixels640, [1, 3, INPUT_SIZE, INPUT_SIZE]),
  });
  const depthTensor = depthOutput.predicted_depth ?? depthOutput[Object.keys(depthOutput)[0]!];
  if (depthTensor === undefined || depthTensor.data instanceof BigInt64Array) {
    throw new Error("Модель глубины не вернула тензор");
  }
  const raw = depthTensor.data as Float32Array;
  const mapWidth = depthTensor.dims[3] ?? DEPTH_SIZE;
  const mapHeight = depthTensor.dims[2] ?? DEPTH_SIZE;

  // Приводим карту к входу регрессора и обнуля поля letterbox, как при обучении.
  const depth = new Float32Array(ROOM_SIZE * ROOM_SIZE);
  for (let row = 0; row < ROOM_SIZE; row += 1) {
    for (let column = 0; column < ROOM_SIZE; column += 1) {
      const canvasX = ((column + 0.5) * INPUT_SIZE) / ROOM_SIZE;
      const canvasY = ((row + 0.5) * INPUT_SIZE) / ROOM_SIZE;
      const inside =
        canvasX >= prepared.padX &&
        canvasX <= prepared.padX + prepared.drawWidth &&
        canvasY >= prepared.padY &&
        canvasY <= prepared.padY + prepared.drawHeight;
      if (!inside) continue;
      const sourceX = Math.min(mapWidth - 1, Math.floor(((column + 0.5) * mapWidth) / ROOM_SIZE));
      const sourceY = Math.min(mapHeight - 1, Math.floor(((row + 0.5) * mapHeight) / ROOM_SIZE));
      depth[row * ROOM_SIZE + column] = raw[sourceY * mapWidth + sourceX] ?? 0;
    }
  }
  const low = percentile(depth, 0.02);
  const high = percentile(depth, 0.98);
  const normalized = new Float32Array(depth.length);
  for (let index = 0; index < depth.length; index += 1) {
    const value = depth[index] ?? 0;
    normalized[index] = Math.max(0, Math.min(1, (value - low) / Math.max(high - low, 1e-6)));
  }

  const session = await loadRoomSession();
  const output = await session.run({
    image: new ort.Tensor("float32", prepared.pixels128, [1, 3, ROOM_SIZE, ROOM_SIZE]),
    depth: new ort.Tensor("float32", normalized, [1, 1, ROOM_SIZE, ROOM_SIZE]),
  });
  const tensor = output.dimensionsMm ?? output[Object.keys(output)[0]!];
  if (tensor === undefined || tensor.data instanceof BigInt64Array) {
    throw new Error("Модель размеров комнаты не вернула тензор");
  }
  const values = tensor.data as Float32Array;
  const clamp = (value: number, min: number, max: number): number => {
    const rounded = Math.round((Number.isFinite(value) ? value : 0) / 10) * 10;
    return Math.max(min, Math.min(max, rounded));
  };
  return {
    widthMm: clamp(values[0] ?? 0, 1000, 15000),
    depthMm: clamp(values[1] ?? 0, 1000, 15000),
    heightMm: clamp(values[2] ?? 0, 1800, 4000),
  };
}
