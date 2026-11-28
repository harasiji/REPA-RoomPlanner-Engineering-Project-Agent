import { useState } from "react";
import type { ReactElement } from "react";
import { PhoneFrame } from "./ui/kit";
import {
  AiPlacementScreen,
  CatalogScreen,
  DimensionsScreen,
  EstimateScreen,
  LivingRoomScreen,
  MeasureScreen,
  ProjectsScreen,
  SuggestionsScreen,
} from "./ui/screens";
import type { NavProps, ScreenId } from "./ui/model";

interface ScreenDefinition {
  label: string;
  render: (props: NavProps) => ReactElement;
}

const SCREENS: Record<ScreenId, ScreenDefinition> = {
  projects: { label: "Мои проекты", render: ProjectsScreen },
  measure: { label: "Обмер", render: MeasureScreen },
  livingRoom: { label: "Гостиная", render: LivingRoomScreen },
  aiPlacement: { label: "AI-расстановка", render: AiPlacementScreen },
  catalog: { label: "Каталог мебели", render: CatalogScreen },
  estimate: { label: "Смета", render: EstimateScreen },
  dimensions: { label: "Размеры", render: DimensionsScreen },
  suggestions: { label: "Предложения", render: SuggestionsScreen },
};

const SCREEN_IDS = Object.keys(SCREENS) as ScreenId[];

export function App() {
  const [screen, setScreen] = useState<ScreenId>("projects");

  return (
    <div className="app">
      <header className="app__intro">
        <p className="eyebrow">RoomPlanner · UI-прототип</p>
        <h1>Экраны приложения</h1>
        <p>
          Статическая разметка 390×844. Навигация между экранами работает, данные демонстрационные;
          камера, WASM-ядро и вывод моделей ещё не подключены.
        </p>
      </header>

      <div className="app__picker" role="group" aria-label="Выбор экрана">
        {SCREEN_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`picker-button${screen === id ? " picker-button--active" : ""}`}
            aria-pressed={screen === id}
            onClick={() => setScreen(id)}
          >
            {SCREENS[id].label}
          </button>
        ))}
      </div>

      <main className="app__stage">
        <PhoneFrame
          active={screen}
          dark={screen === "measure"}
          bare={screen === "suggestions"}
          onNavigate={setScreen}
        >
          {SCREENS[screen].render({ onNavigate: setScreen })}
        </PhoneFrame>
      </main>
    </div>
  );
}
