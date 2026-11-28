import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ConstraintsSection,
  EstimateSection,
  FurnitureSection,
  LayoutSection,
  ProcurementSection,
  RoomSection,
} from "./site/sections";
import { applyRoomSet, buildRoomSet, roomSetKey } from "./site/room-set";
import { useProject } from "./site/state";
import type { SectionId } from "./site/types";
import { estimateTotals, formatRub, roomAreaM2 } from "./site/utils";
import { useAutoLayout } from "./site/use-auto-layout";

interface NavItem {
  id: SectionId;
  label: string;
  step: string;
}

const NAV: NavItem[] = [
  { id: "room", label: "Комната", step: "01" },
  { id: "constraints", label: "Ограничения", step: "02" },
  { id: "furniture", label: "Мебель", step: "03" },
  { id: "layout", label: "Расстановка", step: "04" },
  { id: "procurement", label: "Закупка", step: "05" },
  { id: "estimate", label: "Смета", step: "06" },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function InstallButton() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (candidate: Event) => {
      candidate.preventDefault();
      setEvent(candidate as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return <span className="header__hint">Установлено</span>;
  if (event === null) {
    return (
      <button
        type="button"
        className="button button--ghost button--small"
        onClick={() => window.alert("В меню браузера выберите «Добавить на главный экран».")}
      >
        Установить
      </button>
    );
  }
  return (
    <button
      type="button"
      className="button button--secondary button--small"
      onClick={() => {
        void event.prompt().then(() => event.userChoice).then((choice) => {
          if (choice.outcome === "accepted") setInstalled(true);
          setEvent(null);
        });
      }}
    >
      Установить
    </button>
  );
}

function SectionBody({ section, store, onNavigate, layoutStatus }: {
  section: SectionId;
  store: ReturnType<typeof useProject>;
  onNavigate: (target: SectionId) => void;
  layoutStatus: ReturnType<typeof useAutoLayout>;
}): ReactNode {
  switch (section) {
    case "room": return <RoomSection store={store} onNavigate={onNavigate} />;
    case "constraints": return <ConstraintsSection store={store} onNavigate={onNavigate} />;
    case "furniture": return <FurnitureSection store={store} onNavigate={onNavigate} />;
    case "layout": return <LayoutSection store={store} onNavigate={onNavigate} layoutStatus={layoutStatus} />;
    case "procurement": return <ProcurementSection store={store} onNavigate={onNavigate} />;
    case "estimate": return <EstimateSection store={store} onNavigate={onNavigate} />;
  }
}

export function App() {
  const store = useProject();
  const { project, saved, reset } = store;
  const [section, setSection] = useState<SectionId>("room");
  const layoutStatus = useAutoLayout(store);
  const { total } = estimateTotals(project);
  const { update } = store;

  // Пустая комната сама получает комплект из реальных карточек каталога.
  // Повторная генерация возможна только кнопкой: autoFurnishedFor хранит размеры.
  useEffect(() => {
    const { room } = project;
    if (room.widthMm <= 0 || room.depthMm <= 0) return;
    const key = roomSetKey(room);
    if (project.autoFurnishedFor === key) return;
    if (project.furniture.length > 0) {
      update({ autoFurnishedFor: key });
      return;
    }
    const set = buildRoomSet(room, project.roomKind);
    if (set.items.length === 0) {
      update({ autoFurnishedFor: key });
      return;
    }
    update((current) => applyRoomSet(current, set));
  }, [
    project.room.widthMm,
    project.room.depthMm,
    project.roomKind,
    project.autoFurnishedFor,
    project.furniture.length,
    update,
  ]);

  function navigate(target: SectionId) {
    setSection(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="site">
      <header className="site__header">
        <div className="site__header-inner">
          <button type="button" className="brand" onClick={() => navigate("room")}>
            <span className="brand__mark" aria-hidden="true">▦</span>
            <span>
              <strong>REPA</strong>
              <small>План комнаты и смета</small>
            </span>
          </button>
          <div className="site__header-actions">
            <span className="header__stat">{roomAreaM2(project.room).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} м²</span>
            <span className="header__stat">{formatRub(total)}</span>
            <span className={`save-state${saved ? " save-state--saved" : ""}`}>
              {saved ? "Сохранено" : "Сохранение…"}
            </span>
            <InstallButton />
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                if (window.confirm("Сбросить проект и начать заново?")) reset();
              }}
            >
              Сбросить
            </button>
          </div>
        </div>
      </header>

      <div className="site__nav-wrap">
        <nav className="site__nav" aria-label="Этапы работы">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item${section === item.id ? " nav-item--active" : ""}`}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => navigate(item.id)}
            >
              <small>{item.step}</small>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <main className="site__main">
        <SectionBody section={section} store={store} onNavigate={navigate} layoutStatus={layoutStatus} />
      </main>

      <footer className="site__footer">
        <div>
          <strong>REPA</strong>
          <span>Один сайт для телефона, планшета и компьютера.</span>
        </div>
        <ul>
          <li>Данные проекта хранятся в этом браузере.</li>
          <li>Проверяйте габариты и цены перед покупкой.</li>
        </ul>
      </footer>
    </div>
  );
}
