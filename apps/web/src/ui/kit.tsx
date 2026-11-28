import type { ReactNode } from "react";
import type { ScreenId } from "./model";

interface StatusBarProps {
  dark?: boolean;
}

export function StatusBar({ dark = false }: StatusBarProps) {
  return (
    <div className={`status-bar${dark ? " status-bar--dark" : ""}`} aria-hidden="true">
      <span className="status-bar__time">9:41</span>
      <span className="status-bar__icons">
        <span className="status-bar__signal" />
        <span className="status-bar__wifi" />
        <span className="status-bar__battery" />
      </span>
    </div>
  );
}

const TABS: Array<{ id: ScreenId; label: string; glyph: string }> = [
  { id: "projects", label: "Проекты", glyph: "⌂" },
  { id: "measure", label: "Обмер", glyph: "◎" },
  { id: "livingRoom", label: "План", glyph: "▦" },
  { id: "catalog", label: "Мебель", glyph: "▤" },
  { id: "estimate", label: "Смета", glyph: "₽" },
];

interface TabBarProps {
  active: ScreenId;
  dark?: boolean;
  onNavigate: (screen: ScreenId) => void;
}

export function TabBar({ active, dark = false, onNavigate }: TabBarProps) {
  return (
    <nav className={`tab-bar${dark ? " tab-bar--dark" : ""}`} aria-label="Основная навигация">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`tab-bar__item${active === tab.id ? " tab-bar__item--active" : ""}`}
          aria-current={active === tab.id ? "page" : undefined}
          onClick={() => onNavigate(tab.id)}
        >
          <span className="tab-bar__glyph" aria-hidden="true">{tab.glyph}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

interface PhoneFrameProps extends StatusBarProps, TabBarProps {
  children: ReactNode;
  /** Точная копия макета: экран сам рисует статус-бар и индикатор. */
  bare?: boolean;
}

export function PhoneFrame({
  children,
  active,
  dark = false,
  onNavigate,
  bare = false,
}: PhoneFrameProps) {
  if (bare) {
    return <div className="phone phone--bare">{children}</div>;
  }

  return (
    <div className="phone">
      <div className={`phone__screen${dark ? " phone__screen--dark" : ""}`}>
        <StatusBar dark={dark} />
        <div className="phone__scroll">{children}</div>
        <div className="phone__home-indicator" aria-hidden="true" />
      </div>
      <TabBar active={active} dark={dark} onNavigate={onNavigate} />
    </div>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  dark?: boolean;
}

export function ScreenHeader({ title, subtitle, action, dark = false }: ScreenHeaderProps) {
  return (
    <header className={`screen-header${dark ? " screen-header--dark" : ""}`}>
      <div>
        <h1 className="screen-header__title">{title}</h1>
        {subtitle === undefined ? null : (
          <p className="screen-header__subtitle">{subtitle}</p>
        )}
      </div>
      {action}
    </header>
  );
}

export function PrototypeNote({ dark = false }: { dark?: boolean }) {
  return (
    <p className={`prototype-note${dark ? " prototype-note--dark" : ""}`}>
      Прототип интерфейса: демонстрационные данные. Обмер и распознавание мебели не выполняются.
    </p>
  );
}

interface SectionTitleProps {
  children: ReactNode;
  aside?: ReactNode;
}

export function SectionTitle({ children, aside }: SectionTitleProps) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      {aside}
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" className="button button--primary" onClick={onClick}>
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" className="button button--ghost" onClick={onClick}>
      {children}
    </button>
  );
}
