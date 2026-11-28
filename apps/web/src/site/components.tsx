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

export function PlanSvg({ room, openings, placements, furniture, className = "" }: {
  room: DimensionsMm;
  openings: Opening[];
  placements: Placement[];
  furniture: FurnitureItem[];
  className?: string;
}) {
  const margin = 480;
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
        const label = item?.title ?? placement.id;
        return (
          <g key={placement.id} className={item?.owned ? "plan__item plan__item--owned" : "plan__item"}>
            <rect x={placement.x} y={placement.y} width={placement.widthMm} height={placement.depthMm} rx={80} />
            <text x={placement.x + placement.widthMm / 2} y={placement.y + placement.depthMm / 2} textAnchor="middle">
              {label.length > 18 ? `${label.slice(0, 17)}…` : label}
            </text>
          </g>
        );
      })}
      <text className="plan__dimension" x={room.widthMm / 2} y={-140} textAnchor="middle">{formatCm(room.widthMm)}</text>
      <text className="plan__dimension" x={-140} y={room.depthMm / 2} textAnchor="middle" transform={`rotate(-90 -140 ${room.depthMm / 2})`}>
        {formatCm(room.depthMm)}
      </text>
    </svg>
  );
}
