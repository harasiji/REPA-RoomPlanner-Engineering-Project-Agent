#!/usr/bin/env node
/**
 * REPA: импорт реальных карточек мебели Столплита.
 *
 * Правила:
 * - берём только URL из sitemap и только /internet-magazin/kupit/;
 * - не добавляем query-параметры (robots.txt запрещает /*?);
 * - не обходим блокировки, не трогаем личные/служебные разделы;
 * - между запросами --delay мс (по умолчанию 1000);
 * - габариты переводим в мм, materialRaw сохраняем как есть.
 */
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

const SITEMAP = "https://www.stolplit.ru/sitemap.xml";
const HOST = "www.stolplit.ru";
const SHOP = "Столплит";
const USER_AGENT =
  "REPA catalog importer/0.1 (+https://github.com/harasiji/REPA-RoomPlanner-Engineering-Project-agent)";

// Слова в slug карточки. Отсекаем фасады, ручки и прочую фурнитуру.
const FURNITURE_SLUG = /(stol|stul|kreslo|divan|krovat|shkaf|garderob|komod|tumb|stella|knizh|kuhnya|kuxnya|matras|puf|banket)/i;
const NOT_FURNITURE_SLUG = /(fasad|ruchk|furnitur|petlya|dekor|plintus|krep|bolt|zamok|nog|korpus|karkas|modul|napolnenie|detal|zagushk|napravlyayushch)/i;
const NOT_FURNITURE_TITLE = /(корпус|каркас|основание|фасад|ручка|петля|фурнитура|наполнение|заглушка|направляющ|детал|плинтус|услуга|доставка)/i;

const SLUG_CATEGORY = [
  [/stol/i, "Столы"],
  [/stul/i, "Стулья"],
  [/kreslo/i, "Кресла"],
  [/divan/i, "Диваны"],
  [/krovat/i, "Кровати"],
  [/shkaf|garderob/i, "Шкафы"],
  [/komod/i, "Комоды"],
  [/tumb/i, "Тумбы"],
  [/stella|knizh/i, "Стеллажи"],
  [/kuhnya|kuxnya/i, "Кухни"],
  [/matras/i, "Матрасы"],
  [/puf|banket/i, "Пуфы и банкетки"],
];

function slugCategory(url) {
  const slug = decodeURIComponent(new URL(url).pathname);
  for (const [pattern, category] of SLUG_CATEGORY) {
    if (pattern.test(slug)) return category;
  }
  return "";
}

function modelKey(item) {
  return [
    item.category,
    item.title.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim(),
    item.widthMm,
    item.depthMm,
    item.heightMm,
  ].join("|");
}

const CATEGORY_RULES = [
  [/стол/i, "Столы"],
  [/стул/i, "Стулья"],
  [/кресло/i, "Кресла"],
  [/диван/i, "Диваны"],
  [/кроват/i, "Кровати"],
  [/шкаф|гардероб/i, "Шкафы"],
  [/комод/i, "Комоды"],
  [/тумб/i, "Тумбы"],
  [/стеллаж|книжн/i, "Стеллажи"],
  [/кухн|гарнитур/i, "Кухни"],
  [/матрас/i, "Матрасы"],
  [/пуф|банкет/i, "Пуфы и банкетки"],
];

function options() {
  const args = process.argv.slice(2);
  const get = (name, fallback) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 ? args[index + 1] : fallback;
  };
  return {
    limit: Math.max(1, Number(get("limit", "100"))),
    perCategory: Math.max(1, Number(get("per-category", "20"))),
    perModel: Math.max(1, Number(get("per-model", "2"))),
    delay: Math.max(0, Number(get("delay", "1000"))),
    out: resolve(get("out", "src/site/catalogs/stolplit.json")),
    resume: args.includes("--resume"),
    quiet: args.includes("--quiet"),
  };
}

function log(message, quiet) {
  if (!quiet) process.stderr.write(`${message}\n`);
}

function decode(text) {
  return String(text ?? "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&times;/gi, "×")
    .replace(/&mdash;/gi, "—")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

function clean(text) {
  return decode(text).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function match(html, pattern) {
  const found = html.match(pattern);
  return found === null ? "" : clean(found[1]);
}

function toNumber(text) {
  const value = String(text).replace(/\s/g, "").replace(",", ".").replace(/[^\d.-]/g, "");
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toMillimeters(value, unit) {
  const number = toNumber(value);
  if (number <= 0) return 0;
  const text = String(unit).toLowerCase();
  if (text.includes("см")) return Math.round(number * 10);
  if (text.includes("мм")) return Math.round(number);
  if (text === "м") return Math.round(number * 1000);
  return Math.round(number);
}

function normalizeMaterial(raw) {
  const text = String(raw).toLowerCase();
  if (text.includes("массив") || text.includes("дуб") || text.includes("сосн")) return "solid";
  if (text.includes("металл") || text.includes("сталь")) return "metal";
  if (text.includes("лдсп") || text.includes("дсп") || text.includes("мдф")) return "ldsp";
  if (text.includes("смеш")) return "mixed";
  if (text.trim() === "") return "mixed";
  return "mixed";
}

function availabilityLabel(href) {
  if (href.includes("InStock")) return "В наличии";
  if (href.includes("OutOfStock")) return "Нет в наличии";
  if (href.includes("PreOrder")) return "Под заказ";
  return href === "" ? "" : href;
}

function categoryFor(title) {
  for (const [pattern, category] of CATEGORY_RULES) {
    if (pattern.test(title)) return category;
  }
  return "Мебель";
}

function sectionAfter(html, heading) {
  const marker = html.indexOf(heading);
  if (marker < 0) return "";
  const tail = html.slice(marker);
  const next = tail.indexOf("table__item", heading.length + 1);
  return next < 0 ? tail : tail.slice(0, next);
}

export function parseDimensions(html) {
  const section = sectionAfter(html, 'table__title">Размеры');
  if (section === "") return { widthMm: 0, depthMm: 0, heightMm: 0 };
  const text = clean(section);
  const pattern = /(?:Ш|Ширина)\s*([\d.,]+)\s*[X×x]\s*(?:В|Высота)\s*([\d.,]+)\s*[X×x]\s*(?:Г|Глубина)\s*([\d.,]+)\s*(мм|см|м)(?=\s|$|\)|\.)/i;
  const found = text.match(pattern);
  if (found === null) return { widthMm: 0, depthMm: 0, heightMm: 0 };
  const [, width, height, depth, unit] = found;
  return {
    widthMm: toMillimeters(width, unit),
    depthMm: toMillimeters(depth, unit),
    heightMm: toMillimeters(height, unit),
  };
}

function parseMaterial(html) {
  const section = sectionAfter(html, 'table__title">Материалы');
  if (section === "") return "";
  const pattern = /table--td__content">\s*Материал\s*<\/div>[\s\S]{0,600}?table--td__content">\s*([^<]+?)\s*<\/div>/i;
  return match(section, pattern);
}

export function parseProduct(html, url) {
  const title = match(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i).replace(/\s*Код\s+[A-Z0-9]+\s*$/i, "");
  const sku = match(html, /<meta[^>]+itemprop="sku"[^>]+content="([^"]+)"/i);
  const priceRub = Math.round(toNumber(match(html, /<meta[^>]+itemprop="price"[^>]+content="([^"]+)"/i)));
  const currency = match(html, /<meta[^>]+itemprop="priceCurrency"[^>]+content="([^"]+)"/i);
  const availabilityHref = match(html, /<link[^>]+itemprop="availability"[^>]+href="([^"]+)"/i);
  const materialRaw = parseMaterial(html);
  const dimensions = parseDimensions(html);

  if (NOT_FURNITURE_TITLE.test(title)) {
    throw new Error("не готовое изделие");
  }
  if (title === "" || sku === "" || dimensions.widthMm <= 0 || dimensions.depthMm <= 0) {
    throw new Error("нет названия, артикула или габаритов");
  }

  return {
    id: `stolplit-${sku}`,
    sku,
    title,
    category: categoryFor(title),
    shop: SHOP,
    priceRub,
    currency: currency || "RUB",
    ...dimensions,
    material: normalizeMaterial(materialRaw),
    materialRaw,
    url,
    availability: availabilityLabel(availabilityHref),
    parsedAt: new Date().toISOString(),
  };
}

function isProductUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.hostname !== HOST) return false;
  if (parsed.search !== "" || parsed.hash !== "") return false;
  if (!parsed.pathname.startsWith("/internet-magazin/kupit/")) return false;
  const slug = decodeURIComponent(parsed.pathname);
  return FURNITURE_SLUG.test(slug) && !NOT_FURNITURE_SLUG.test(slug);
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function productUrls() {
  const index = await fetchText(SITEMAP);
  const maps = [...index.matchAll(/<loc>([^<]*eshop[^<]*\.xml)<\/loc>/gi)].map((item) => item[1]);
  const urls = [];
  for (const map of maps) {
    const xml = await fetchText(map);
    for (const item of xml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
      const url = item[1].trim();
      if (isProductUrl(url) && !urls.includes(url)) urls.push(url);
    }
  }
  return urls;
}

function toCsv(items) {
  const header = ["id", "название", "магазин", "цена", "ширина", "глубина", "высота", "материал", "ссылка", "наличие"];
  const rows = items.map((item) =>
    [
      item.id,
      item.title,
      item.shop,
      item.priceRub,
      item.widthMm,
      item.depthMm,
      item.heightMm,
      item.materialRaw,
      item.url,
      item.availability,
    ]
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(";"),
  );
  return `\uFEFF${header.join(";")}\n${rows.join("\n")}\n`;
}

async function writeOutput(target, content) {
  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.tmp`;
  await writeFile(temporary, content, "utf8");
  await rename(temporary, target);
}

async function main() {
  const config = options();
  let already = new Set();
  if (config.resume && existsSync(config.out)) {
    const old = JSON.parse(await readFile(config.out, "utf8"));
    already = new Set((old.items ?? []).map((item) => item.id));
  }

  log(`Собираю URL из ${SITEMAP}…`, config.quiet);
  const urls = await productUrls();
  log(`Карточек мебели в sitemap: ${urls.length}`, config.quiet);

  const items = config.resume ? JSON.parse(await readFile(config.out, "utf8")).items : [];
  const seen = new Set(already);
  const categoryCounts = new Map();
  const modelCounts = new Map();
  for (const item of items) {
    categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
    modelCounts.set(modelKey(item), (modelCounts.get(modelKey(item)) ?? 0) + 1);
  }
  let fetched = 0;
  let skipped = 0;
  let failed = 0;
  const budget = config.limit * 12;

  for (const url of urls) {
    if (items.length >= config.limit || fetched >= budget) break;
    const slugCategoryName = slugCategory(url);
    if (slugCategoryName !== "" && (categoryCounts.get(slugCategoryName) ?? 0) >= config.perCategory) {
      skipped += 1;
      continue;
    }
    await new Promise((done) => setTimeout(done, config.delay));
    fetched += 1;
    try {
      const item = parseProduct(await fetchText(url), url);
      if (seen.has(item.id)) {
        skipped += 1;
        continue;
      }
      if ((categoryCounts.get(item.category) ?? 0) >= config.perCategory) {
        skipped += 1;
        continue;
      }
      const key = modelKey(item);
      if ((modelCounts.get(key) ?? 0) >= config.perModel) {
        skipped += 1;
        continue;
      }
      seen.add(item.id);
      categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
      modelCounts.set(key, (modelCounts.get(key) ?? 0) + 1);
      items.push(item);
      log(`${items.length}/${config.limit} ${item.title} · ${item.widthMm}×${item.depthMm}×${item.heightMm} мм`, config.quiet);
    } catch (error) {
      failed += 1;
      log(`Пропущено: ${url} (${error instanceof Error ? error.message : String(error)})`, config.quiet);
    }
  }

  const catalog = {
    shop: SHOP,
    source: SITEMAP,
    parsedAt: new Date().toISOString(),
    count: items.length,
    items,
  };
  await writeOutput(config.out, `${JSON.stringify(catalog, null, 2)}\n`);
  const csvTarget = config.out.replace(/\.json$/i, ".csv");
  await writeOutput(csvTarget, toCsv(items));

  process.stdout.write(
    `REPA: ${items.length} позиций в мм → ${config.out}\nCSV → ${csvTarget}\nПросмотрено ${fetched} карточек, пропущено ${skipped}, ошибок ${failed}.\n`,
  );
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch((error) => {
    process.stderr.write(`Ошибка импорта: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
