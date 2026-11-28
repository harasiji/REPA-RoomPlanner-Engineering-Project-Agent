import type { Material } from "./types";

export interface ParsedVoice {
  room?: { widthMm: number; depthMm: number; heightMm?: number };
  budgetRub?: number;
  material?: Material;
  furniture?: Array<{ title: string; widthMm: number; depthMm: number }>;
  summary: string[];
  unknown: string[];
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function speechRecognitionAvailable(): boolean {
  if (typeof window === "undefined") return false;
  const candidate = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return candidate.SpeechRecognition !== undefined || candidate.webkitSpeechRecognition !== undefined;
}

export function startDictation(onText: (text: string) => void, onError: (message: string) => void): () => void {
  const candidate = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
  if (Ctor === undefined) {
    onError("Браузер не поддерживает голосовой ввод. Используйте текстовое поле.");
    return () => undefined;
  }
  const recognition = new Ctor();
  recognition.lang = "ru-RU";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript ?? "";
    if (transcript !== "") onText(transcript);
  };
  recognition.onerror = (event) => onError(`Ошибка распознавания: ${event.error}`);
  recognition.start();
  return () => recognition.stop();
}

function toMillimeters(value: number | undefined, unit: string): number | undefined {
  if (value === undefined) return undefined;
  if (unit.includes("см")) return Math.round(value * 10);
  if (unit.includes("мм")) return Math.round(value);
  return Math.round(value * 1000);
}

/** Разбор русской фразы вида «комната 4 на 3, диван 2 метра, бюджет 80 тысяч». */
export function parseVoiceCommand(text: string): ParsedVoice {
  const normalized = text.toLowerCase().replace(/,/g, " ");
  const summary: string[] = [];
  const unknown: string[] = [];
  const result: ParsedVoice = { summary, unknown };

  const room = normalized.match(/комнат\w*\s+(\d+(?:[.,]\d+)?)\s*(?:на|х|x|×)\s*(\d+(?:[.,]\d+)?)/);
  if (room !== null) {
    result.room = {
      widthMm: Math.round(Number(room[1]!.replace(",", ".")) * 1000),
      depthMm: Math.round(Number(room[2]!.replace(",", ".")) * 1000),
    };
    summary.push(`комната ${room[1]} × ${room[2]} м`);
  }

  const height = normalized.match(/(?:высота|потолок)\s+(\d+(?:[.,]\d+)?)/);
  if (height !== undefined && height !== null) {
    result.room = result.room ?? { widthMm: 5400, depthMm: 4200 };
    result.room.heightMm = Math.round(Number(height[1]!.replace(",", ".")) * 1000);
    summary.push(`высота ${height[1]} м`);
  }

  const budget = normalized.match(/бюджет\w*\s+([\d\s]+)\s*(тысяч|тыс|т|рубл|₽)?/);
  if (budget !== null) {
    const raw = Number(budget[1]!.replace(/\s/g, ""));
    const multiplier = budget[2] !== undefined ? 1000 : 1;
    const value = raw * multiplier;
    if (value >= 1000) {
      result.budgetRub = value;
      summary.push(`бюджет ${value.toLocaleString("ru-RU")} ₽`);
    }
  }

  if (normalized.includes("массив")) {
    result.material = "solid";
    summary.push("материал: массив");
  } else if (normalized.includes("лдсп")) {
    result.material = "ldsp";
    summary.push("материал: ЛДСП");
  } else if (normalized.includes("металл")) {
    result.material = "metal";
    summary.push("материал: металл");
  }

  const furniture: ParsedVoice["furniture"] = [];
  const sofa = normalized.match(/диван\w*\s+(\d+(?:[.,]\d+)?)\s*(м|метр|см)?/);
  if (sofa !== null) {
    const width = toMillimeters(Number(sofa[1]!.replace(",", ".")), sofa[2] ?? "м");
    if (width !== undefined) {
      furniture.push({ title: "Диван", widthMm: width, depthMm: 950 });
      summary.push(`диван ${width} мм`);
    }
  }
  const table = normalized.match(/стол\w*\s+(\d+(?:[.,]\d+)?)\s*(м|метр|см)?/);
  if (table !== null) {
    const width = toMillimeters(Number(table[1]!.replace(",", ".")), table[2] ?? "м");
    if (width !== undefined) {
      furniture.push({ title: "Стол", widthMm: width, depthMm: 700 });
      summary.push(`стол ${width} мм`);
    }
  }
  if (furniture.length > 0) result.furniture = furniture;

  if (summary.length === 0) unknown.push("Не удалось распознать размеры, бюджет или материал. Попробуйте: «комната 4 на 3, бюджет 80 тысяч».");
  return result;
}
