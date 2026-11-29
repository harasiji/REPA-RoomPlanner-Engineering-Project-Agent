import { useState } from "react";
import { checkDepthQuality, estimateRoomDimensions, recognizeFurniture } from "../models/inference";
import type { DepthQuality, Detection, RecognitionResult, RoomEstimate } from "../models/inference";
import { Button, Card, NumberField, PlanSvg, SelectField, StatusTag, TextField } from "./components";
import { catalogItemToFurniture, mergeCatalogOffers, offerOverrideFromShopOffer, stolplitCatalog } from "./catalog";
import type { CatalogItem } from "./catalog";
import { matchOffer, parseOffers, rankOffers } from "./offers";
import { applyRoomSet, buildRoomSet, cartLineCount, inferRoomKind } from "./room-set";
import type { ProjectStore } from "./state";
import type {
  AcquisitionMode,
  FurnitureItem,
  Material,
  OpeningSide,
  RoomKind,
  SectionId,
  ShopOffer,
} from "./types";
import {
  ACQUISITION_LABELS,
  MATERIAL_LABELS,
  ROOM_KIND_LABELS,
  SOURCE_LABELS,
  emptyOffer,
} from "./types";
import {
  estimateTotals,
  exportEstimateCsv,
  exportProjectJson,
  formatCm,
  formatMm,
  formatRub,
  missingServiceFields,
  offerFor,
  roomAreaM2,
} from "./utils";
import { parseVoiceCommand, speechRecognitionAvailable, startDictation } from "./voice";
import type { LayoutStatus } from "./use-auto-layout";

interface SectionProps {
  store: ProjectStore;
  onNavigate: (section: SectionId) => void;
  layoutStatus?: LayoutStatus;
}

function PhotoRecognition({ onAdd, offers, options }: {
  onAdd: (detection: Detection, widthMm: number, offer?: ShopOffer) => void;
  offers: ShopOffer[];
  options: { material: Material; toleranceMm: number; perItemLimitRub: number };
}) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [widths, setWidths] = useState<Record<number, number>>({});
  const [picked, setPicked] = useState<Record<number, ShopOffer>>({});
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [quality, setQuality] = useState<DepthQuality[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [depthError, setDepthError] = useState("");

  async function run() {
    if (file === null) return;
    setBusy(true);
    setError("");
    setDepthError("");
    setResult(null);
    setQuality(null);
    setWidths({});
    setPicked({});
    setSelected(new Set());
    try {
      const recognition = await recognizeFurniture(file);
      setResult(recognition);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  async function checkQuality() {
    if (file === null || result === null) return;
    setChecking(true);
    setDepthError("");
    try {
      setQuality(await checkDepthQuality(file, result.detections));
    } catch (cause) {
      setDepthError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setChecking(false);
    }
  }

  function toggle(index: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  const ready = selected.size > 0 && [...selected].every((index) => (widths[index] ?? 0) > 0);

  return (
    <Card title="Распознавание по фото" subtitle="YOLO11n-seg находит мебель; реальные размеры задаёте вы">
      <label className="field field--wide">
        <span>Фото мебели</span>
        <input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <div className="inline-actions">
        <Button onClick={run} disabled={file === null || busy}>
          {busy ? "Распознаю…" : "Распознать"}
        </Button>
      </div>
      {error === "" ? null : <p className="hint">{error}</p>}
      {result === null ? null : (
        <>
          <p className="hint">
            Найдено {result.detections.length} на фото {result.imageWidth} × {result.imageHeight} px.
            Для каждого предмета укажите реальную ширину: глубина оценивается по пропорции рамки
            либо берётся из подобранной реальной карточки каталога. Оба значения — гипотеза до проверки.
          </p>
          <div className="inline-actions">
            <Button variant="secondary" onClick={checkQuality} disabled={checking}>
              {checking ? "Проверяю глубину…" : "Проверить качество снимка"}
            </Button>
          </div>
          {depthError === "" ? null : <p className="hint">{depthError}</p>}
          {quality === null ? null : (
            <p className="hint">
              Depth Anything V2 проверяет однородность глубины в рамке. Он не измеряет метры:
              при сильном разбросе размер по пропорции может быть неточным.
            </p>
          )}
          <div className="offer-list">
            {result.detections.map((detection, index) => {
              const widthMm = widths[index] ?? 0;
              const itemQuality = quality?.[index];
              const chosen = picked[index];
              const depthMm = chosen?.depthMm ?? Math.round(widthMm * detection.height / Math.max(1, detection.width));
              const suggestions = widthMm > 0
                ? rankOffers(
                    { title: detection.label, widthMm, depthMm: chosen?.depthMm ?? 0 },
                    offers,
                    { ...options, limit: 3 },
                  )
                : [];
              return (
                <article className="offer-card" key={`${detection.label}-${index}`}>
                  <header>
                    <strong>{detection.label}</strong>
                    <StatusTag kind={selected.has(index) ? "ok" : "info"}>
                      {Math.round(detection.confidence * 100)}%
                    </StatusTag>
                  </header>
                  <p>
                    Рамка {Math.round(detection.width)} × {Math.round(detection.height)} px ·
                    {" "}глубина {chosen === undefined ? "по пропорции" : "по карточке каталога"}: {" "}
                    {widthMm > 0 ? formatMm(depthMm) : "0 мм"}
                  </p>
                  {itemQuality === undefined ? null : (
                    <p className="hint">
                      {itemQuality.stable
                        ? "Глубина однородна — пропорции пригодны для оценки."
                        : `Глубина в рамке неоднородна (разброс ${(itemQuality.spread * 100).toFixed(0)}%) — измерьте вручную.`}
                    </p>
                  )}
                  <div className="field-grid field-grid--four">
                    <NumberField
                      label="Реальная ширина, мм"
                      value={widthMm}
                      onChange={(value) => {
                        setWidths((current) => ({ ...current, [index]: value }));
                        setPicked((current) => {
                          if (current[index] === undefined) return current;
                          const next = { ...current };
                          delete next[index];
                          return next;
                        });
                      }}
                    />
                  </div>
                  {suggestions.length === 0 ? null : (
                    <div className="hint">
                      Реальные карточки по ширине {formatMm(widthMm)} — габариты из каталога, а не из фото:
                      {suggestions.map(({ offer }) => (
                        <div key={offer.id}>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => {
                              setPicked((current) => ({ ...current, [index]: offer }));
                              setWidths((current) => ({ ...current, [index]: offer.widthMm }));
                            }}
                          >
                            {offer.title}
                          </button>
                          {" "}— {offer.widthMm} × {offer.depthMm} × {offer.heightMm} мм · {formatRub(offer.priceRub)}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="inline-actions">
                    <Button variant="secondary" onClick={() => toggle(index)}>
                      {selected.has(index) ? "Не добавлять" : "Выбрать"}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
          {selected.size === 0 ? null : (
            <Button disabled={!ready} onClick={() => {
              selected.forEach((index) => {
                const detection = result.detections[index];
                const widthMm = widths[index] ?? 0;
                if (detection !== undefined && widthMm > 0) onAdd(detection, widthMm, picked[index]);
              });
              setResult(null);
              setWidths({});
              setPicked({});
              setSelected(new Set());
              setQuality(null);
            }}>
              Добавить выбранные в список
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

function RoomPhotoEstimate({ onApply }: { onApply: (estimate: RoomEstimate) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [estimate, setEstimate] = useState<RoomEstimate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (file === null) return;
    setBusy(true);
    setError("");
    setEstimate(null);
    try {
      setEstimate(await estimateRoomDimensions(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось оценить размеры комнаты");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Размеры по фото" subtitle="Модель оценивает габариты комнаты по снимку и карте глубины">
      <label className="field field--wide">
        <span>Фото комнаты</span>
        <input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <div className="inline-actions">
        <Button onClick={run} disabled={file === null || busy}>
          {busy ? "Оцениваю…" : "Оценить размеры"}
        </Button>
      </div>
      {error === "" ? null : <p className="hint">{error}</p>}
      {estimate === null ? null : (
        <>
          <p className="hint">
            <StatusTag kind="warn">Гипотеза</StatusTag> Одно фото без калибровки не даёт измерение:
            подтвердите размеры вручную перед расстановкой.
          </p>
          <p>
            Ширина {formatMm(estimate.widthMm)} · Глубина {formatMm(estimate.depthMm)} · Высота {formatMm(estimate.heightMm)}
          </p>
          <div className="inline-actions">
            <Button variant="secondary" onClick={() => onApply(estimate)}>Применить размеры</Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function RoomSection({ store, onNavigate }: SectionProps) {
  const { project, update } = store;
  const [voiceText, setVoiceText] = useState("");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [dictating, setDictating] = useState(false);
  const [newOpening, setNewOpening] = useState<{
    side: OpeningSide;
    offsetMm: number;
    widthMm: number;
    kind: "door" | "window" | "outlet";
  }>({ side: "south", offsetMm: 0, widthMm: 0, kind: "door" });

  function applyVoice(text: string) {
    const parsed = parseVoiceCommand(text);
    update((current) => ({
      room: parsed.room ? { ...current.room, ...parsed.room } : current.room,
      constraints: {
        ...current.constraints,
        budgetRub: parsed.budgetRub ?? current.constraints.budgetRub,
        material: parsed.material ?? current.constraints.material,
      },
      furniture: [
        ...current.furniture,
        ...(parsed.furniture ?? []).map((item, index) => ({
          id: `voice-${Date.now()}-${index}`,
          title: item.title,
          category: "Голосовой ввод",
          widthMm: item.widthMm,
          depthMm: item.depthMm,
          heightMm: 0,
          priceRub: 0,
          owned: true,
          source: "voice" as const,
          verified: false,
          priority: 1,
        })),
      ],
      roomSource: "voice",
    }));
    setVoiceMessage(parsed.summary.length > 0 ? parsed.summary.join("; ") : parsed.unknown[0] ?? "");
  }

  return (
    <div className="section-grid section-grid--room">
      <div className="section-grid__main">
        <Card title="Габариты комнаты" subtitle="Размеры в миллиметрах — основа для расстановки">
          <div className="field-grid">
            <NumberField label="Ширина" value={project.room.widthMm} onChange={(value) => update({ room: { ...project.room, widthMm: value }, roomSource: "manual" })} />
            <NumberField label="Глубина" value={project.room.depthMm} onChange={(value) => update({ room: { ...project.room, depthMm: value }, roomSource: "manual" })} />
            <NumberField label="Высота" value={project.room.heightMm} onChange={(value) => update({ room: { ...project.room, heightMm: value }, roomSource: "manual" })} />
          </div>
          <p className="hint">Источник: {SOURCE_LABELS[project.roomSource]}</p>
        </Card>

        <RoomPhotoEstimate
          onApply={(estimate) => update((current) => ({
            room: {
              ...current.room,
              widthMm: estimate.widthMm,
              depthMm: estimate.depthMm,
              heightMm: estimate.heightMm,
            },
            roomSource: "scan",
            roomVerified: false,
          }))}
        />

        <Card title="Голосовой ввод" subtitle="Например: «комната 4 на 3, диван 2 метра, бюджет 80 тысяч»">
          <textarea
            className="voice-input"
            value={voiceText}
            onChange={(event) => setVoiceText(event.target.value)}
            placeholder="Опишите комнату, мебель и бюджет"
            rows={3}
          />
          <div className="inline-actions">
            <Button onClick={() => applyVoice(voiceText)} disabled={voiceText.trim() === ""}>Разобрать фразу</Button>
            {speechRecognitionAvailable() ? (
              <Button variant="secondary" disabled={dictating} onClick={() => {
                setDictating(true);
                startDictation((text) => { setVoiceText(text); applyVoice(text); setDictating(false); }, (message) => { setVoiceMessage(message); setDictating(false); });
              }}>{dictating ? "Слушаю…" : "Диктовать"}</Button>
            ) : null}
          </div>
          {voiceMessage === "" ? null : <p className="hint">{voiceMessage}</p>}
        </Card>

        <Card title="Проёмы" subtitle="Двери учитываются при расстановке: зона открывания исключается">
          <div className="field-grid field-grid--four">
            <SelectField label="Сторона" value={newOpening.side} options={[
              { value: "north", label: "Север" }, { value: "south", label: "Юг" },
              { value: "west", label: "Запад" }, { value: "east", label: "Восток" },
            ]} onChange={(value) => setNewOpening({ ...newOpening, side: value })} />
            <NumberField label="Отступ" value={newOpening.offsetMm} onChange={(value) => setNewOpening({ ...newOpening, offsetMm: value })} />
            <NumberField label="Ширина" value={newOpening.widthMm} onChange={(value) => setNewOpening({ ...newOpening, widthMm: value })} />
            <SelectField label="Тип" value={newOpening.kind} options={[
              { value: "door", label: "Дверь" }, { value: "window", label: "Окно" }, { value: "outlet", label: "Розетка" },
            ]} onChange={(value) => setNewOpening({ ...newOpening, kind: value })} />
          </div>
          <div className="inline-actions">
            <Button variant="secondary" onClick={() => {
              update((current) => ({ openings: [...current.openings, { id: `opening-${Date.now()}`, ...newOpening }] }));
              setNewOpening({ side: "south", offsetMm: 0, widthMm: 0, kind: "door" });
            }}>Добавить</Button>
          </div>
          <div className="chip-list">
            {project.openings.map((opening) => (
              <button key={opening.id} type="button" className="chip" onClick={() => update({ openings: project.openings.filter((item) => item.id !== opening.id) })}>
                {opening.kind === "door" ? "Дверь" : opening.kind === "window" ? "Окно" : "Розетка"} · {formatMm(opening.widthMm)}
              </button>
            ))}
          </div>
        </Card>
      </div>

      <aside className="section-grid__side">
        <Card title="План комнаты" subtitle={`${roomAreaM2(project.room).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} м²`}>
          {project.room.widthMm <= 0 || project.room.depthMm <= 0 ? (
            <p className="hint">Укажите ширину и глубину комнаты.</p>
          ) : (
            <PlanSvg room={project.room} openings={project.openings} placements={[]} furniture={project.furniture} />
          )}
          <Button onClick={() => onNavigate("furniture")}>Добавить мебель</Button>
        </Card>

        <Card
          title="Комплект для комнаты"
          subtitle={`${ROOM_KIND_LABELS[project.roomKind === "auto" ? inferRoomKind(project.room) : project.roomKind]} · ${cartLineCount(project)} позиций в смете`}
        >
          <p className="hint">
            Подбираем реальные карточки каталога под размеры комнаты. Замена комплекта не трогает
            мебель, добавленную вручную; цена и наличие берутся из снимка каталога.
          </p>
          <div className="field-grid">
            <SelectField
              label="Тип комнаты"
              value={project.roomKind}
              options={(Object.keys(ROOM_KIND_LABELS) as RoomKind[]).map((kind) => ({ value: kind, label: ROOM_KIND_LABELS[kind] }))}
              onChange={(value) => update({ roomKind: value, autoFurnishedFor: "" })}
            />
          </div>
          <div className="inline-actions">
            <Button
              variant="secondary"
              disabled={project.room.widthMm <= 0 || project.room.depthMm <= 0}
              onClick={() => {
                const set = buildRoomSet(project.room, project.roomKind);
                update((current) => applyRoomSet(current, set));
              }}
            >
              Собрать комплект заново
            </Button>
          </div>
        </Card>
      </aside>
    </div>
  );
}

export function ConstraintsSection({ store, onNavigate }: SectionProps) {
  const { project, update } = store;
  const constraints = project.constraints;
  function patch(patchValue: Partial<typeof constraints>) {
    update({ constraints: { ...constraints, ...patchValue } });
  }
  const missing = missingServiceFields(constraints);

  return (
    <div className="section-grid">
      <Card title="Бюджет и ограничения" subtitle="Смета пересчитывается при изменении">
        <div className="field-grid">
          <NumberField label="Общий бюджет" value={constraints.budgetRub} step={1000} suffix="₽" onChange={(value) => patch({ budgetRub: value })} />
          <NumberField label="Лимит на позицию" value={constraints.perItemLimitRub} step={1000} suffix="₽" onChange={(value) => patch({ perItemLimitRub: value })} />
          <NumberField label="Минимальный проход" value={constraints.passageMm} step={50} onChange={(value) => patch({ passageMm: value })} />
          <NumberField label="Допуск по габаритам" value={constraints.toleranceMm} step={10} onChange={(value) => patch({ toleranceMm: value })} />
          <SelectField label="Материал" value={constraints.material} options={(Object.keys(MATERIAL_LABELS) as Material[]).map((key) => ({ value: key, label: MATERIAL_LABELS[key] }))} onChange={(value) => patch({ material: value })} />
        </div>
      </Card>

      <Card title="Способ приобретения">
        <div className="mode-grid">
          {(Object.keys(ACQUISITION_LABELS) as AcquisitionMode[]).map((mode) => (
            <button
              type="button"
              key={mode}
              className={`mode-card${constraints.acquisition === mode ? " mode-card--active" : ""}`}
              onClick={() => patch({ acquisition: mode })}
            >
              <strong>{ACQUISITION_LABELS[mode]}</strong>
              <small>
                {mode === "retail"
                  ? "Укажите магазин, цену и ссылку на товар"
                  : mode === "used"
                    ? "Импортируйте объявления и сверьте габариты"
                    : "Заполните реквизиты, КП и обоснование"}
              </small>
            </button>
          ))}
        </div>
      </Card>

      {constraints.acquisition === "service" ? (
        <Card title="Служебная закупка" subtitle="Поля для сметы и обоснования выбора">
          <div className="field-grid">
            <TextField label="Назначение помещения" value={constraints.service.purpose} onChange={(value) => patch({ service: { ...constraints.service, purpose: value } })} />
            <TextField label="Ответственный" value={constraints.service.responsible} onChange={(value) => patch({ service: { ...constraints.service, responsible: value } })} />
            <TextField label="Статья бюджета" value={constraints.service.budgetArticle} onChange={(value) => patch({ service: { ...constraints.service, budgetArticle: value } })} />
            <TextField label="Ссылка на КП" value={constraints.service.kpUrl} onChange={(value) => patch({ service: { ...constraints.service, kpUrl: value } })} />
          </div>
          <label className="field field--wide">
            <span>Обоснование выбора поставщика</span>
            <textarea rows={3} value={constraints.service.justification} onChange={(event) => patch({ service: { ...constraints.service, justification: event.target.value } })} />
          </label>
          {missing.length > 0 ? <p className="hint">Заполните: {missing.join(", ")}</p> : null}
        </Card>
      ) : null}

      <div className="section-footer">
        <Button onClick={() => onNavigate("furniture")}>Далее: мебель</Button>
      </div>
    </div>
  );
}

export function FurnitureSection({ store, onNavigate }: SectionProps) {
  const { project, update } = store;
  const [draft, setDraft] = useState({ title: "", widthMm: 0, depthMm: 0, heightMm: 0, priceRub: 0, owned: true });
  const [catalogCategory, setCatalogCategory] = useState("all");
  const [catalogQuery, setCatalogQuery] = useState("");
  const catalogCategories = [...new Set(stolplitCatalog.items.map((item) => item.category))];
  const visibleCatalog = stolplitCatalog.items.filter((item) =>
    (catalogCategory === "all" || item.category === catalogCategory) &&
    (catalogQuery.trim() === "" || item.title.toLowerCase().includes(catalogQuery.trim().toLowerCase())),
  );

  function addCatalogItems(items: CatalogItem[], toPlan: boolean) {
    update((current) => {
      const existing = new Set(current.furniture.map((item) => item.id));
      const additions = items
        .filter((item) => !existing.has(`catalog-${item.id}`))
        .map(catalogItemToFurniture);
      return {
        furniture: [...current.furniture, ...additions],
        selectedIds: toPlan ? [...new Set([...current.selectedIds, ...additions.map((item) => item.id)])] : current.selectedIds,
        shopOffers: mergeCatalogOffers(current.shopOffers),
      };
    });
  }

  function addItem(
    item: Omit<FurnitureItem, "id" | "category" | "source" | "verified" | "priority"> &
      Partial<Pick<FurnitureItem, "id" | "category" | "source" | "verified" | "priority">>,
    offer?: ShopOffer,
  ) {
    update((current) => {
      const id = item.id ?? `manual-${Date.now()}`;
      return {
        furniture: [
          ...current.furniture,
          {
            category: "Ручной ввод",
            source: "manual",
            verified: false,
            priority: 2,
            ...item,
            id,
          },
        ],
        ...(offer === undefined ? {} : { offers: { ...current.offers, [id]: offerOverrideFromShopOffer(offer) } }),
      };
    });
  }

  function patchItem(id: string, patchValue: Partial<FurnitureItem>) {
    update((current) => ({
      furniture: current.furniture.map((item) => (item.id === id ? { ...item, ...patchValue } : item)),
    }));
  }

  return (
    <div className="section-grid">
      <Card title="Добавление мебели" subtitle="Своя мебель учитывается в плане, но не в смете покупки">
        <div className="field-grid">
          <TextField label="Название" value={draft.title} onChange={(value) => setDraft({ ...draft, title: value })} placeholder="Например, комод" />
          <NumberField label="Ширина" value={draft.widthMm} onChange={(value) => setDraft({ ...draft, widthMm: value })} />
          <NumberField label="Глубина" value={draft.depthMm} onChange={(value) => setDraft({ ...draft, depthMm: value })} />
          <NumberField label="Высота" value={draft.heightMm} onChange={(value) => setDraft({ ...draft, heightMm: value })} />
          <NumberField label="Цена, ₽" value={draft.priceRub} step={100} suffix="₽" onChange={(value) => setDraft({ ...draft, priceRub: value })} />
          <SelectField label="Есть в наличии" value={draft.owned ? "yes" : "no"} options={[{ value: "yes", label: "Да" }, { value: "no", label: "Нет" }]} onChange={(value) => setDraft({ ...draft, owned: value === "yes" })} />
        </div>
        <div className="inline-actions">
          <Button onClick={() => {
            if (draft.title.trim() === "") return;
            addItem({
              title: draft.title.trim(),
              widthMm: draft.widthMm,
              depthMm: draft.depthMm,
              heightMm: draft.heightMm,
              priceRub: draft.priceRub,
              owned: draft.owned,
            });
            setDraft({ title: "", widthMm: 0, depthMm: 0, heightMm: 0, priceRub: 0, owned: true });
          }} disabled={draft.title.trim() === ""}>Добавить позицию</Button>
        </div>
      </Card>

      <PhotoRecognition
        offers={project.shopOffers}
        options={{
          material: project.constraints.material,
          toleranceMm: project.constraints.toleranceMm,
          perItemLimitRub: project.constraints.perItemLimitRub,
        }}
        onAdd={(detection, referenceMm, offer) => addItem({
          title: offer?.title ?? detection.label,
          widthMm: referenceMm,
          depthMm: offer?.depthMm ?? Math.round(referenceMm * detection.height / Math.max(1, detection.width)),
          heightMm: offer?.heightMm ?? 0,
          priceRub: 0,
          owned: false,
          source: "scan",
          verified: offer !== undefined,
          priority: 2,
        }, offer)}
      />

      <Card
        title={`Каталог ${stolplitCatalog.shop}`}
        subtitle={`${stolplitCatalog.count} позиций · размеры в мм · снимок от ${new Date(stolplitCatalog.parsedAt).toLocaleDateString("ru-RU")}`}
      >
        <p className="hint">
          Реальные карточки из sitemap магазина. Габариты переведены в миллиметры; цена и наличие
          соответствуют моменту снимка — перепроверьте перед покупкой.
        </p>
        <div className="field-grid field-grid--four">
          <TextField label="Поиск" value={catalogQuery} onChange={setCatalogQuery} placeholder="Например, диван" />
          <SelectField
            label="Категория"
            value={catalogCategory}
            options={[{ value: "all", label: "Все" }, ...catalogCategories.map((category) => ({ value: category, label: category }))]}
            onChange={setCatalogCategory}
          />
        </div>
        <div className="inline-actions">
          <Button
            variant="secondary"
            disabled={project.room.widthMm <= 0 || project.room.depthMm <= 0}
            onClick={() => {
              const set = buildRoomSet(project.room, project.roomKind);
              update((current) => applyRoomSet(current, set));
            }}
          >
            Собрать комплект под комнату
          </Button>
        </div>
        <div className="inline-actions">
          <Button variant="secondary" onClick={() => addCatalogItems(visibleCatalog, false)} disabled={visibleCatalog.length === 0}>
            Добавить видимые в список
          </Button>
          <Button variant="secondary" onClick={() => addCatalogItems(visibleCatalog, true)} disabled={visibleCatalog.length === 0}>
            Добавить видимые в чертёж
          </Button>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>Позиция</th><th>Габариты, мм</th><th>Материал</th><th>Цена</th><th>Наличие</th><th /></tr>
            </thead>
            <tbody>
              {visibleCatalog.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.title}</strong>
                    <small>{item.category} · {item.sku}</small>
                    <a href={item.url} target="_blank" rel="noreferrer">Карточка</a>
                  </td>
                  <td className="data-table__numbers">{item.widthMm} × {item.depthMm} × {item.heightMm}</td>
                  <td>{MATERIAL_LABELS[item.material]}{item.materialRaw === "" ? null : <small>{item.materialRaw}</small>}</td>
                  <td>{formatRub(item.priceRub)}</td>
                  <td>{item.availability}</td>
                  <td>
                    <button type="button" className="link-button" onClick={() => addCatalogItems([item], false)}>В список</button>
                    <button type="button" className="link-button" onClick={() => addCatalogItems([item], true)}>В чертёж</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Список мебели" subtitle={`${project.furniture.length} позиций · размеры в мм`}>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>Позиция</th><th>Габариты, мм</th><th>Цена</th><th>Есть</th><th>В плане</th><th>Источник</th><th /></tr>
            </thead>
            <tbody>
              {project.furniture.map((item) => (
                <tr key={item.id}>
                  <td>
                    <input value={item.title} onChange={(event) => patchItem(item.id, { title: event.target.value })} aria-label={`Название ${item.title}`} />
                    <small>{item.category}</small>
                  </td>
                  <td className="data-table__numbers">
                    <input type="number" value={item.widthMm} onChange={(event) => patchItem(item.id, { widthMm: Number(event.target.value) })} aria-label="Ширина" />
                    <span>×</span>
                    <input type="number" value={item.depthMm} onChange={(event) => patchItem(item.id, { depthMm: Number(event.target.value) })} aria-label="Глубина" />
                    <span>×</span>
                    <input type="number" value={item.heightMm} onChange={(event) => patchItem(item.id, { heightMm: Number(event.target.value) })} aria-label="Высота" />
                  </td>
                  <td><input type="number" value={item.priceRub} step={100} onChange={(event) => patchItem(item.id, { priceRub: Number(event.target.value) })} aria-label="Цена" /></td>
                  <td><input type="checkbox" checked={item.owned} onChange={(event) => patchItem(item.id, { owned: event.target.checked })} aria-label={`Есть в наличии: ${item.title}`} /></td>
                  <td>
                    <input type="checkbox" checked={project.selectedIds.includes(item.id)} onChange={(event) => update({ selectedIds: event.target.checked ? [...project.selectedIds, item.id] : project.selectedIds.filter((id) => id !== item.id) })} aria-label={`В плане: ${item.title}`} />
                  </td>
                  <td>{SOURCE_LABELS[item.source]}</td>
                  <td><button type="button" className="link-button" onClick={() => update({ furniture: project.furniture.filter((entry) => entry.id !== item.id), selectedIds: project.selectedIds.filter((id) => id !== item.id) })}>Удалить</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="section-footer">
        <Button onClick={() => onNavigate("layout")}>К расстановке</Button>
      </div>
    </div>
  );
}

export function LayoutSection({ store, onNavigate, layoutStatus }: SectionProps) {
  const { project, update } = store;
  const variant = project.layouts?.variants.find((item) => item.id === project.selectedVariantId) ?? project.layouts?.variants[0];

  return (
    <div className="section-grid section-grid--layout">
      <div className="section-grid__main">
        <Card title="Варианты расстановки" subtitle="Расчёт обновляется автоматически при изменении данных" aside={layoutStatus?.busy ? <span className="hint">Считаю…</span> : null}>
          {layoutStatus?.error === undefined || layoutStatus.error === "" ? null : <p className="hint">{layoutStatus.error}</p>}
          {project.layouts === null || project.layouts.variants.length === 0 ? (
            <p className="hint">Укажите размеры комнаты и выберите мебель для расстановки.</p>
          ) : (
            <div className="variant-grid">
              {project.layouts.variants.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`variant-card${variant?.id === item.id ? " variant-card--active" : ""}`}
                  onClick={() => update({ selectedVariantId: item.id })}
                >
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                  <span>{item.placements.length} предметов · {(item.usedAreaMm2 / 1_000_000).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} м²</span>
                  <StatusTag kind={item.rejected.length === 0 ? "ok" : "warn"}>
                    {item.rejected.length === 0 ? "Все предметы размещены" : `Не размещено: ${item.rejected.length}`}
                  </StatusTag>
                </button>
              ))}
            </div>
          )}
        </Card>

        {variant === undefined ? null : (
          <Card title={variant.title} subtitle={`Минимальный зазор: ${formatMm(variant.minClearanceMm)}`}>
            <PlanSvg room={project.room} openings={project.openings} placements={variant.placements} furniture={project.furniture} className="plan--large" />
            <ul className="fact-list">
              {variant.placements.map((placement) => {
                const item = project.furniture.find((entry) => entry.id === placement.id);
                return (
                  <li key={placement.id}>
                    <strong>{item?.title ?? placement.id}:</strong> {formatCm(placement.widthMm)} × {formatCm(placement.depthMm)} · x={formatMm(placement.x)}, y={formatMm(placement.y)}
                  </li>
                );
              })}
              {variant.rejected.map((item) => (
                <li key={item.id}><strong>{item.title}:</strong> {item.reason}</li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <aside className="section-grid__side">
        <Card title="Параметры проверки" subtitle="Что учитывает расстановка">
          <ul className="fact-list">
            <li>Габариты комнаты и мебели в миллиметрах</li>
            <li>Зона открывания дверей</li>
            <li>Зазор между крупными предметами: {formatMm(project.constraints.passageMm)}</li>
            <li>Между мелкими предметами: до {formatMm(Math.min(project.constraints.passageMm, 250))}</li>
          </ul>
        </Card>
        <div className="section-footer">
          <Button onClick={() => onNavigate("procurement")}>К покупкам</Button>
        </div>
      </aside>
    </div>
  );
}

function assignOffer(store: ProjectStore, itemId: string, offer: ShopOffer | null) {
  store.update((current) => {
    const currentOffer = offerFor(current, { id: itemId } as FurnitureItem);
    return {
      offers: {
        ...current.offers,
        [itemId]: {
          ...currentOffer,
          priceRub: offer?.priceRub ?? 0,
          shop: offer?.shop ?? "",
          url: offer?.url ?? "",
          availability: offer?.availability ?? "",
          offerId: offer?.id ?? "",
          confirmed: offer === null,
        },
      },
      selectedIds: current.selectedIds.includes(itemId) ? current.selectedIds : [...current.selectedIds, itemId],
    };
  });
}

export function ProcurementSection({ store, onNavigate }: SectionProps) {
  const { project, update } = store;
  const { lines, total } = estimateTotals(project);
  const [targetId, setTargetId] = useState("");
  const [materialFilter, setMaterialFilter] = useState<Material | "all">("all");
  const [maxPrice, setMaxPrice] = useState(0);
  const [importText, setImportText] = useState("");
  const [imported, setImported] = useState<ShopOffer[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const targets = project.furniture.filter((item) => !item.owned);
  const target = targets.find((item) => item.id === targetId) ?? targets[0];
  const filteredOffers = project.shopOffers.filter((offer) =>
    (materialFilter === "all" || offer.material === materialFilter) &&
    (maxPrice <= 0 || offer.priceRub <= maxPrice),
  );

  function doImport(text: string) {
    const parsed = parseOffers(text);
    setImported(parsed.offers);
    setImportErrors(parsed.errors);
  }

  function patchLine(id: string, patchValue: Partial<ReturnType<typeof offerFor>>) {
    update((current) => ({
      offers: {
        ...current.offers,
        [id]: { ...offerFor(current, { id } as FurnitureItem), ...patchValue },
      },
    }));
  }

  return (
    <div className="section-grid">
      <Card title="Предложения магазинов" subtitle={`${project.shopOffers.length} предложений · выберите позицию и назначьте предложение`}>
        <div className="field-grid field-grid--four">
          <SelectField label="Для позиции" value={target?.id ?? ""} options={targets.map((item) => ({ value: item.id, label: item.title }))} onChange={setTargetId} />
          <SelectField label="Материал" value={materialFilter} options={[{ value: "all" as const, label: "Любой" }, ...(Object.keys(MATERIAL_LABELS) as Material[]).map((key) => ({ value: key, label: MATERIAL_LABELS[key] }))]} onChange={setMaterialFilter} />
          <NumberField label="Цена до" value={maxPrice} step={100} suffix="₽" onChange={setMaxPrice} />
        </div>
        <div className="inline-actions">
          <Button variant="secondary" onClick={() => update({ shopOffers: mergeCatalogOffers(project.shopOffers) })}>
            Обновить каталог {stolplitCatalog.shop}
          </Button>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Предложение</th><th>Габариты, мм</th><th>Материал</th><th>Цена</th><th>Сверка</th><th /></tr></thead>
            <tbody>
              {filteredOffers.map((offer) => {
                const match = target === undefined
                  ? null
                  : matchOffer(offer, target, project.constraints.material, project.constraints.toleranceMm, project.constraints.perItemLimitRub);
                return (
                  <tr key={offer.id}>
                    <td><strong>{offer.title}</strong><small>{offer.shop}</small></td>
                    <td>{offer.widthMm} × {offer.depthMm} × {offer.heightMm}</td>
                    <td>{MATERIAL_LABELS[offer.material]}</td>
                    <td>{formatRub(offer.priceRub)}</td>
                    <td>
                      {match === null ? "" : match.compatible ? "Подходит" : match.issues.join("; ")}
                    </td>
                    <td><button type="button" className="link-button" disabled={target === undefined} onClick={() => assignOffer(store, target!.id, offer)}>В смету</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Импорт объявлений" subtitle="CSV с колонками: название, магазин, цена, ширина, глубина, высота, материал, ссылка">
        <label className="field field--wide">
          <span>Файл CSV / JSON</span>
          <input type="file" accept=".csv,.json,.txt,text/csv,application/json" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file === undefined) return;
            void file.text().then((text) => { setImportText(text); doImport(text); });
          }} />
        </label>
        <textarea
          className="voice-input"
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          placeholder="название;магазин;цена;ширина;глубина;высота;материал;ссылка"
          rows={4}
        />
        <div className="inline-actions">
          <Button variant="secondary" onClick={() => doImport(importText)} disabled={importText.trim() === ""}>Разобрать</Button>
        </div>
        {importErrors.map((error) => <p className="hint" key={error}>{error}</p>)}
        {imported.length === 0 ? null : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Объявление</th><th>Габариты, мм</th><th>Цена</th><th>Сверка</th><th /></tr></thead>
              <tbody>
                {imported.map((offer) => {
                  const match = target === undefined
                    ? null
                    : matchOffer(offer, target, project.constraints.material, project.constraints.toleranceMm, project.constraints.perItemLimitRub);
                  return (
                    <tr key={offer.id}>
                      <td><strong>{offer.title}</strong><small>{offer.shop}</small></td>
                      <td>{offer.widthMm} × {offer.depthMm} × {offer.heightMm}</td>
                      <td>{formatRub(offer.priceRub)}</td>
                      <td>{match === null ? "" : match.compatible ? "Подходит" : match.issues.join("; ")}</td>
                      <td>
                        <button type="button" className="link-button" onClick={() => update({ shopOffers: [...project.shopOffers, offer] })}>В каталог</button>
                        <button type="button" className="link-button" disabled={target === undefined} onClick={() => assignOffer(store, target!.id, offer)}>В смету</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Позиции к покупке" subtitle={`${lines.length} позиций · итого ${formatRub(total)}`}>
        {lines.length === 0 ? <p className="hint">Отметьте покупаемую мебель в разделе «Мебель».</p> : (
          <div className="offer-list">
            {lines.map((line) => (
              <article className="offer-card" key={line.item.id}>
                <header><strong>{line.item.title}</strong></header>
                <p>{formatCm(line.item.widthMm)} × {formatCm(line.item.depthMm)} × {formatCm(line.item.heightMm)} · {MATERIAL_LABELS[project.constraints.material]}</p>
                <div className="field-grid">
                  <NumberField label="Цена" value={line.priceRub} step={100} suffix="₽" onChange={(value) => patchLine(line.item.id, { priceRub: value })} />
                  <TextField label="Магазин / продавец" value={line.shop} onChange={(value) => patchLine(line.item.id, { shop: value })} />
                  <TextField label="Ссылка" value={line.url} onChange={(value) => patchLine(line.item.id, { url: value })} />
                  <TextField label="Наличие" value={line.availability} onChange={(value) => patchLine(line.item.id, { availability: value })} />
                </div>
                {project.constraints.acquisition === "service" ? (
                  <div className="field-grid">
                    <TextField label="Поставщик" value={line.supplier} onChange={(value) => patchLine(line.item.id, { supplier: value })} />
                    <TextField label="Ссылка на КП" value={line.kpUrl} onChange={(value) => patchLine(line.item.id, { kpUrl: value })} />
                    <TextField label="Обоснование" value={line.justification} onChange={(value) => patchLine(line.item.id, { justification: value })} />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </Card>

      <div className="section-footer">
        <Button onClick={() => onNavigate("estimate")}>Открыть смету</Button>
      </div>
    </div>
  );
}

export function EstimateSection({ store, onNavigate }: SectionProps) {
  const { project, update } = store;
  const { lines, total, overBudget, overItemLimit } = estimateTotals(project);
  const percent = project.constraints.budgetRub > 0 ? Math.min(100, (total / project.constraints.budgetRub) * 100) : 0;

  function selectOffer(itemId: string, offerId: string) {
    const offer = project.shopOffers.find((item) => item.id === offerId) ?? null;
    assignOffer(store, itemId, offer);
  }

  return (
    <div className="section-grid">
      <Card title="Смета проекта" subtitle={`${ACQUISITION_LABELS[project.constraints.acquisition]} · ${MATERIAL_LABELS[project.constraints.material]}`}>
        <div className="estimate-hero">
          <div>
            <span>Итого к закупке</span>
            <strong>{formatRub(total)}</strong>
            <small>Бюджет: {formatRub(project.constraints.budgetRub)}</small>
          </div>
          <div className={`budget-bar${overBudget > 0 ? " budget-bar--over" : ""}`} role="img" aria-label={`Использовано ${percent.toFixed(0)}% бюджета`}>
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
        {project.constraints.budgetRub === 0 ? null : overBudget > 0 ? (
          <p className="hint">Превышение бюджета: {formatRub(overBudget)}</p>
        ) : (
          <p className="hint">Осталось в бюджете: {formatRub(project.constraints.budgetRub - total)}</p>
        )}
        {overItemLimit.length > 0 ? <p className="hint">Выше лимита на позицию: {overItemLimit.map((line) => line.item.title).join(", ")}</p> : null}
      </Card>

      <Card title="Позиции сметы" subtitle="Предложения подставлены из каталога; выбор сохраняется">
        <p className="hint">
          Смета заполняется сама: для каждой покупаемой позиции подставлена реальная карточка из
          снимка {stolplitCatalog.shop} от {new Date(stolplitCatalog.parsedAt).toLocaleDateString("ru-RU")}.
          Ручная замена не перетирается; цену и наличие проверьте по ссылке на товар.
        </p>
        <div className="table-scroll">
          <table className="data-table data-table--estimate">
            <thead><tr><th>Позиция</th><th>Предложение</th><th>Цена</th><th>Магазин</th><th>Ссылка</th></tr></thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.item.id}>
                  <td><strong>{line.item.title}</strong><small>{formatCm(line.item.widthMm)} × {formatCm(line.item.depthMm)}</small></td>
                  <td>
                    <select value={line.offerId} onChange={(event) => selectOffer(line.item.id, event.target.value)} aria-label={`Предложение для ${line.item.title}`}>
                      <option value="">Другое</option>
                      {project.shopOffers.map((offer) => (
                        <option key={offer.id} value={offer.id}>{offer.title} · {offer.shop} · {formatRub(offer.priceRub)}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="number" value={line.priceRub} step={100} onChange={(event) => update({
                      offers: { ...project.offers, [line.item.id]: { ...offerFor(project, line.item), priceRub: Number(event.target.value) } },
                    })} aria-label={`Цена ${line.item.title}`} />
                  </td>
                  <td>{line.shop}</td>
                  <td>{line.url === "" ? "" : <a href={line.url} target="_blank" rel="noreferrer">Открыть</a>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Выгрузка" subtitle="CSV открывается в таблицах; печать сохраняет смету в PDF">
        <div className="inline-actions">
          <Button onClick={() => exportEstimateCsv(project)}>Смета CSV</Button>
          <Button variant="secondary" onClick={() => exportProjectJson(project)}>Проект JSON</Button>
          <Button variant="secondary" onClick={() => window.print()}>Печать / PDF</Button>
        </div>
        <p className="hint">Проект сохраняется в этом браузере. Проверяйте цены и наличие перед покупкой.</p>
      </Card>
      <div className="section-footer">
        <Button variant="secondary" onClick={() => onNavigate("procurement")}>К предложениям</Button>
      </div>
    </div>
  );
}

export { emptyOffer };
