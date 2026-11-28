import type { ReactNode } from "react";
import type { DimensionsMm, FurnitureItem, Opening, Placement } from "./types";
import { formatCm, formatMm } from "./utils";

export function Card({ title, subtitle, children, aside }: {
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <header className="card__header">
        <div>
          <h2>{title}</h2>
          {subtitle === undefined ? null : <p>{subtitle}</p>}
        </div>
        {aside}
      </header>
      <div className="card__body">{children}</div>
    </section>
  );
}

export function StatusTag({ kind = "info", children }: { kind?: "ok" | "warn" | "info"; children: ReactNode }) {
  return <span className={`tag tag--${kind}`}>{children}</span>;
}

export function NumberField({ label, value, onChange, suffix = "мм", min = 0, step = 10 }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
  step?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <span className="field__control">
        <input
          type="number"
          value={value}
          min={min}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <small>{suffix}</small>
      </span>
    </label>
  );
}

export function TextField({ label, value, onChange, placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="field field--wide">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Button({ children, onClick, variant = "primary", disabled = false }: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
}) {
  return (
    <button type="button" className={`button button--${variant}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function openingRect(opening: Opening, room: DimensionsMm) {
  const depth = 90;
  switch (opening.side) {
    case "north": return { x: opening.offsetMm, y: 0, w: opening.widthMm, h: depth };
    case "south": return { x: opening.offsetMm, y: room.depthMm - depth, w: opening.widthMm, h: depth };
    case "west": return { x: 0, y: opening.offsetMm, w: depth, h: opening.widthMm };
    case "east": return { x: room.widthMm - depth, y: opening.offsetMm, w: depth, h: opening.widthMm };
  }
}

/** Короткая подпись на плане: полное название остаётся в списке и в tooltip. */
export function planLabel(title: string): string {
  const cleaned = title
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b[А-Яа-яЁёA-Za-z]{2,}-\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").filter(Boolean);
  return words.length > 3 ? words.slice(0, 3).join(" ") : cleaned;
}

function fitPlanLabel(label: string, widthMm: number, depthMm: number) {
  const availableWidth = Math.max(60, widthMm - 72);
  const availableHeight = Math.max(60, depthMm - 72);
  const byWidth = availableWidth / (0.58 * Math.max(1, label.length));
  const byHeight = availableHeight / 1.25;
  const fontSize = Math.max(58, Math.min(160, byWidth, byHeight));
  const maxChars = Math.max(2, Math.floor(availableWidth / (0.58 * fontSize)));
  const shown = label.length > maxChars ? `${label.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…` : label;
  return { shown, fontSize };
}

export function PlanSvg({ room, openings, placements, furniture, className = "" }: {
  room: DimensionsMm;
  openings: Opening[];
  placements: Placement[];
  furniture: FurnitureItem[];
  className?: string;
}) {
  const widthLabel = formatCm(room.widthMm);
  const depthLabel = formatCm(room.depthMm);
  const dimensionFont = Math.max(80, Math.min(190, Math.min(room.widthMm, room.depthMm) / 18));
  const longestDimension = Math.max(widthLabel.length, depthLabel.length);
  const margin = Math.max(480, Math.ceil(longestDimension * 0.58 * dimensionFont * 1.3 + 120));
  const dimensionOffset = -margin * 0.42;

  return (
    <svg
      className={`plan ${className}`}
      viewBox={`${-margin} ${-margin} ${room.widthMm + margin * 2} ${room.depthMm + margin * 2}`}
      role="img"
      aria-label={`План комнаты ${formatMm(room.widthMm)} на ${formatMm(room.depthMm)}`}
    >
      <rect className="plan__floor" x={0} y={0} width={room.widthMm} height={room.depthMm} />
      {openings.map((opening) => {
        const rect = openingRect(opening, room);
        return (
          <rect
            key={opening.id}
            className={`plan__opening plan__opening--${opening.kind}`}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={rect.h}
          />
        );
      })}
      {placements.map((placement) => {
        const item = furniture.find((entry) => entry.id === placement.id);
        const label = planLabel(item?.title ?? placement.id);
        const { shown, fontSize } = fitPlanLabel(label, placement.widthMm, placement.depthMm);
        const centerX = placement.x + placement.widthMm / 2;
        const centerY = placement.y + placement.depthMm / 2;
        const sizeLabel = `${Math.round(placement.widthMm)}×${Math.round(placement.depthMm)}`;
        const subFontSize = Math.round(fontSize * 0.72);
        const showSize = placement.widthMm > 520 && placement.depthMm > 380 &&
          placement.widthMm > sizeLabel.length * 0.58 * subFontSize;
        return (
          <g key={placement.id} className={item?.owned ? "plan__item plan__item--owned" : "plan__item"}>
            <title>{item?.title ?? placement.id}</title>
            <rect x={placement.x} y={placement.y} width={placement.widthMm} height={placement.depthMm} rx={80} />
            <text
              className="plan__label"
              x={centerX}
              y={showSize ? centerY - fontSize * 0.35 : centerY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={fontSize}
            >
              {shown}
            </text>
            {showSize ? (
              <text
                className="plan__label plan__label--size"
                x={centerX}
                y={centerY + fontSize * 0.6}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={subFontSize}
              >
                {sizeLabel}
              </text>
            ) : null}
          </g>
        );
      })}
      <text
        className="plan__dimension"
        x={room.widthMm / 2}
        y={dimensionOffset}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={dimensionFont}
      >
        {widthLabel}
      </text>
      <text
        className="plan__dimension"
        x={dimensionOffset}
        y={room.depthMm / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={dimensionFont}
        transform={`rotate(-90 ${dimensionOffset} ${room.depthMm / 2})`}
      >
        {depthLabel}
      </text>
    </svg>
  );
}
