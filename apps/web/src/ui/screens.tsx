import {
  formatArea,
  formatCm,
  formatMm,
  formatRub,
  SAMPLE_FURNITURE,
  SAMPLE_ROOM,
  selectedFurniture,
  totalRub,
} from "./model";
import type { FurnitureItem, NavProps } from "./model";
import {
  GhostButton,
  PrimaryButton,
  PrototypeNote,
  ScreenHeader,
  SectionTitle,
} from "./kit";

interface ProjectCardProps {
  title: string;
  area: string;
  status: string;
  onOpen: () => void;
}

function ProjectCard({ title, area, status, onOpen }: ProjectCardProps) {
  return (
    <button type="button" className="project-card" onClick={onOpen}>
      <img
        className="project-card__image"
        src="https://placehold.co/88x88/DDEAAB/172D23?text=%D0%9F%D0%BB%D0%B0%D0%BD"
        alt=""
      />
      <span className="project-card__body">
        <strong>{title}</strong>
        <span>{area} · комната</span>
        <small>{status}</small>
      </span>
      <span className="project-card__arrow" aria-hidden="true">›</span>
    </button>
  );
}

export function ProjectsScreen({ onNavigate }: NavProps) {
  return (
    <div className="screen">
      <ScreenHeader
        title="Мои проекты"
        subtitle="Черновики и примеры планировок"
        action={<span className="header-action" aria-label="Добавить проект">+</span>}
      />
      <label className="search-field">
        <span aria-hidden="true">⌕</span>
        <input type="search" placeholder="Поиск проекта" />
      </label>
      <SectionTitle aside={<button type="button" className="text-button" onClick={() => onNavigate("measure")}>Новый</button>}>
        Проекты
      </SectionTitle>
      <div className="stack">
        <ProjectCard title="Гостиная" area={formatArea()} status="Открыт 28 ноя" onOpen={() => onNavigate("livingRoom")} />
        <ProjectCard title="Спальня" area="14,2 м²" status="Пример" onOpen={() => onNavigate("livingRoom")} />
        <ProjectCard title="Кухня" area="11,8 м²" status="Пример" onOpen={() => onNavigate("livingRoom")} />
      </div>
      <PrimaryButton onClick={() => onNavigate("measure")}>Обмерять комнату</PrimaryButton>
      <PrototypeNote />
    </div>
  );
}

export function MeasureScreen({ onNavigate }: NavProps) {
  return (
    <div className="screen">
      <ScreenHeader title="Обмер комнаты" subtitle="Шаг 1 из 3 · Камера" dark />
      <div className="camera-preview" role="img" aria-label="Заглушка-preview камеры: камера не подключена">
        <img
          src="https://placehold.co/390x300/202D28/DDEAAB?text=%D0%9A%D0%B0%D0%BC%D0%B5%D1%80%D0%B0+%D0%BD%D0%B5+%D0%BF%D0%BE%D0%B4%D0%BA%D0%BB%D1%8E%D1%87%D0%B5%D0%BD%D0%B0"
          alt=""
        />
        <span className="camera-preview__badge">Демо-режим</span>
      </div>
      <div className="dark-card">
        <h2>Сканирование помещения</h2>
        <p>
          Камера, глубина и распознавание предметов будут подключены через WebXR и ONNX Runtime Web.
          Сейчас доступен только готовый пример.
        </p>
        <ol className="steps">
          <li>Пройдитесь вдоль стен комнаты.</li>
          <li>Отметьте проёмы и углы.</li>
          <li>Проверьте размеры перед расстановкой.</li>
        </ol>
      </div>
      <div className="button-row">
        <PrimaryButton onClick={() => onNavigate("dimensions")}>Показать размеры</PrimaryButton>
        <GhostButton onClick={() => onNavigate("livingRoom")}>Готовый пример</GhostButton>
      </div>
      <PrototypeNote dark />
    </div>
  );
}

function RoomPlan({ highlight = "sofa" }: { highlight?: string }) {
  const room = SAMPLE_ROOM;
  const items = [
    { id: "sofa", x: 400, y: 400, width: 2200, depth: 950, label: "Диван" },
    { id: "table", x: 1300, y: 2100, width: 1200, depth: 700, label: "Стол" },
    { id: "armchair", x: 4100, y: 1900, width: 850, depth: 900, label: "Кресло" },
    { id: "tv-console", x: 400, y: 3400, width: 1800, depth: 400, label: "Тумба" },
  ];

  return (
    <svg
      className="room-plan"
      viewBox={`-250 -250 ${room.widthMm + 500} ${room.depthMm + 500}`}
      role="img"
      aria-label={`План комнаты ${formatMm(room.widthMm)} на ${formatMm(room.depthMm)}`}
    >
      <rect className="room-plan__floor" x={0} y={0} width={room.widthMm} height={room.depthMm} />
      <rect className="room-plan__walls" x={0} y={0} width={room.widthMm} height={room.depthMm} />
      {items.map((item) => (
        <g key={item.id} className={item.id === highlight ? "room-plan__item room-plan__item--active" : "room-plan__item"}>
          <rect x={item.x} y={item.y} width={item.width} height={item.depth} rx={90} />
          <text x={item.x + item.width / 2} y={item.y + item.depth / 2 + 60} textAnchor="middle">
            {item.label}
          </text>
        </g>
      ))}
      <text className="room-plan__dimension" x={room.widthMm / 2} y={-90} textAnchor="middle">
        {formatCm(room.widthMm)}
      </text>
      <text className="room-plan__dimension" x={-90} y={room.depthMm / 2} textAnchor="middle" transform={`rotate(-90 -90 ${room.depthMm / 2})`}>
        {formatCm(room.depthMm)}
      </text>
    </svg>
  );
}

function FurnitureCard({ item, onSelect }: { item: FurnitureItem; onSelect?: () => void }) {
  const content = (
    <>
      <img src={item.image} alt="" className="furniture-card__image" />
      <span className="furniture-card__body">
        <strong>{item.title}</strong>
        <span>{formatCm(item.widthMm)} × {formatCm(item.depthMm)} × {formatCm(item.heightMm)}</span>
        <small>{formatMm(item.widthMm)} по ширине</small>
        <b>{formatRub(item.priceRub)}</b>
      </span>
    </>
  );

  return onSelect === undefined ? (
    <div className="furniture-card">{content}</div>
  ) : (
    <button type="button" className="furniture-card furniture-card--button" onClick={onSelect}>
      {content}
    </button>
  );
}

export function LivingRoomScreen({ onNavigate }: NavProps) {
  const sofa = SAMPLE_FURNITURE[0]!;
  return (
    <div className="screen">
      <ScreenHeader
        title="Гостиная"
        subtitle={`${formatArea()} · ${formatMm(SAMPLE_ROOM.widthMm)} × ${formatMm(SAMPLE_ROOM.depthMm)}`}
        action={<span className="header-action" aria-label="Дополнительно">⋯</span>}
      />
      <div className="segmented" role="group" aria-label="Режим просмотра">
        <button type="button" className="segmented__item segmented__item--active">2D план</button>
        <button type="button" className="segmented__item" onClick={() => onNavigate("dimensions")}>Размеры</button>
        <button type="button" className="segmented__item" onClick={() => onNavigate("aiPlacement")}>AI</button>
      </div>
      <RoomPlan />
      <SectionTitle aside={<button type="button" className="text-button" onClick={() => onNavigate("catalog")}>Каталог</button>}>
        Предметы на плане
      </SectionTitle>
      <FurnitureCard item={sofa} />
      <div className="button-row">
        <PrimaryButton onClick={() => onNavigate("aiPlacement")}>AI-расстановка</PrimaryButton>
        <GhostButton onClick={() => onNavigate("estimate")}>Смета</GhostButton>
      </div>
      <button type="button" className="text-button text-button--wide" onClick={() => onNavigate("suggestions")}>
        Посмотреть предложения →
      </button>
      <PrototypeNote />
    </div>
  );
}

export function AiPlacementScreen({ onNavigate }: NavProps) {
  return (
    <div className="screen">
      <ScreenHeader title="AI-расстановка" subtitle="Вариант расстановки · демо" />
      <div className="status-chip">[ПЛАНИРУЕТСЯ] вывод модели не подключён</div>
      <div className="option-row" role="group" aria-label="Стиль расстановки">
        <button type="button" className="pill pill--active">Классика</button>
        <button type="button" className="pill">Минимализм</button>
        <button type="button" className="pill">Свободно</button>
      </div>
      <RoomPlan highlight="table" />
      <div className="info-card">
        <h2>Предложенная расстановка</h2>
        <p>
          Проход к дивану — {formatMm(900)}. Расстояние до тумбы — {formatMm(2500)}.
          Значения демонстрационные и требуют проверки после подключения модели.
        </p>
      </div>
      <div className="button-row">
        <PrimaryButton onClick={() => onNavigate("livingRoom")}>Применить в проект</PrimaryButton>
        <GhostButton onClick={() => onNavigate("suggestions")}>Другие идеи</GhostButton>
      </div>
      <PrototypeNote />
    </div>
  );
}

export function CatalogScreen({ onNavigate }: NavProps) {
  return (
    <div className="screen">
      <ScreenHeader title="Каталог мебели" subtitle="Размеры указаны в см, хранятся в мм" />
      <label className="search-field">
        <span aria-hidden="true">⌕</span>
        <input type="search" placeholder="Поиск мебели" />
      </label>
      <div className="option-row" role="group" aria-label="Категории">
        <button type="button" className="pill pill--active">Всё</button>
        <button type="button" className="pill">Диваны</button>
        <button type="button" className="pill">Столы</button>
        <button type="button" className="pill">Хранение</button>
      </div>
      <SectionTitle>Популярное</SectionTitle>
      <div className="stack">
        {SAMPLE_FURNITURE.map((item) => (
          <FurnitureCard key={item.id} item={item} onSelect={() => onNavigate("aiPlacement")} />
        ))}
      </div>
      <PrototypeNote />
    </div>
  );
}

export function EstimateScreen({ onNavigate }: NavProps) {
  const items = selectedFurniture();
  return (
    <div className="screen">
      <ScreenHeader title="Смета проекта" subtitle="Гостиная · черновик" />
      <div className="estimate-total">
        <span>Итого</span>
        <strong>{formatRub(totalRub())}</strong>
        <small>Демонстрационные цены, без учёта доставки</small>
      </div>
      <SectionTitle aside={<span className="muted">{items.length} позиции</span>}>Позиции</SectionTitle>
      <div className="estimate-table" role="table" aria-label="Позиции сметы">
        {items.map((item) => (
          <div className="estimate-row" role="row" key={item.id}>
            <span role="cell">
              <strong>{item.title}</strong>
              <small>{formatCm(item.widthMm)} × {formatCm(item.depthMm)}</small>
            </span>
            <b role="cell">{formatRub(item.priceRub)}</b>
          </div>
        ))}
      </div>
      <PrimaryButton onClick={() => onNavigate("livingRoom")}>Вернуться к плану</PrimaryButton>
      <PrototypeNote />
    </div>
  );
}

export function DimensionsScreen({ onNavigate }: NavProps) {
  const room = SAMPLE_ROOM;
  const metrics = [
    { label: "Ширина", value: formatCm(room.widthMm), raw: formatMm(room.widthMm) },
    { label: "Глубина", value: formatCm(room.depthMm), raw: formatMm(room.depthMm) },
    { label: "Высота", value: formatCm(room.heightMm), raw: formatMm(room.heightMm) },
  ];

  return (
    <div className="screen">
      <ScreenHeader title="Размеры комнаты" subtitle="Гостиная · результат обмера" />
      <div className="area-card">
        <span>Площадь</span>
        <strong>{formatArea(room)}</strong>
        <small>Рассчитано из размеров в мм</small>
      </div>
      <RoomPlan highlight="sofa" />
      <div className="metric-grid">
        {metrics.map((metric) => (
          <div className="metric" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.raw}</small>
          </div>
        ))}
      </div>
      <div className="status-chip status-chip--warning">Результат требует ручной проверки</div>
      <PrimaryButton onClick={() => onNavigate("measure")}>К обмеру</PrimaryButton>
      <PrototypeNote />
    </div>
  );
}

export function SuggestionsScreen({ onNavigate }: NavProps) {
  return (
    <div style={{ width: 390, height: 844, position: "relative", background: "#F6F7F4", overflow: "hidden" }}>
      <div style={{ width: 390, height: 44, left: 0, top: 0, position: "absolute", overflow: "hidden" }}>
        <div style={{ left: 24, top: 13, position: "absolute", color: "#202D28", fontSize: 14, fontFamily: "Inter", fontWeight: "600", lineHeight: 18.9, wordWrap: "break-word" }}>
          9:41
        </div>
        <div style={{ width: 16, height: 16, left: 286, top: 14, position: "absolute", overflow: "hidden" }}>
          <div style={{ width: 10, height: 10, left: 2, top: 2, position: "absolute", outline: "1.70px #202D28 solid", outlineOffset: "-0.85px" }} />
        </div>
        <div style={{ width: 16, height: 16, left: 308, top: 14, position: "absolute", overflow: "hidden" }}>
          <div style={{ width: 12, height: 10, left: 2, top: 3.33, position: "absolute", outline: "1.70px #202D28 solid", outlineOffset: "-0.85px" }} />
        </div>
        <div style={{ width: 21, height: 21, left: 333, top: 13, position: "absolute", overflow: "hidden" }}>
          <div style={{ width: 16.63, height: 8.75, left: 2.63, top: 6.13, position: "absolute", outline: "1.70px #202D28 solid", outlineOffset: "-0.85px" }} />
        </div>
        <div style={{ width: 100, height: 25, left: 145, top: 9, position: "absolute", background: "#16241D", borderRadius: 16 }} />
      </div>

      <div style={{ width: 390, height: 112, left: 0, top: 44, position: "absolute", overflow: "hidden" }}>
        <button
          type="button"
          aria-label="Назад к плану"
          onClick={() => onNavigate("livingRoom")}
          style={{ width: 22, height: 22, left: 20, top: 14, position: "absolute", overflow: "hidden", border: 0, padding: 0, background: "transparent" }}
        >
          <div style={{ width: 6.42, height: 12.83, left: 6.42, top: 4.58, position: "absolute", outline: "1.70px #202D28 solid", outlineOffset: "-0.85px" }} />
        </button>
        <div style={{ left: 52, top: 13, position: "absolute", color: "#202D28", fontSize: 20, fontFamily: "Inter", fontWeight: "600", lineHeight: 27, wordWrap: "break-word" }}>
          Предложения
        </div>
        <div style={{ width: 22, height: 22, left: 346, top: 14, position: "absolute", overflow: "hidden" }}>
          <div style={{ width: 12.83, height: 16.50, left: 4.58, top: 2.75, position: "absolute", outline: "1.70px #202D28 solid", outlineOffset: "-0.85px" }} />
        </div>
        <div style={{ left: 20, top: 61, position: "absolute", color: "#758079", fontSize: 13, fontFamily: "Inter", fontWeight: "400", lineHeight: 17.55, wordWrap: "break-word" }}>
          Сравнение поставщиков
        </div>
      </div>

      <div style={{ width: 390, height: 666, left: 0, top: 140, position: "absolute", overflow: "hidden" }}>
        <div style={{ width: 350, height: 91, left: 20, top: 0, position: "absolute", background: "white", overflow: "hidden", borderRadius: 15 }}>
          <img style={{ width: 91, height: 77, left: 7, top: 7, position: "absolute", borderRadius: 10 }} src="https://placehold.co/91x77" alt="" />
          <div style={{ left: 110, top: 13, position: "absolute", color: "#202D28", fontSize: 16, fontFamily: "Inter", fontWeight: "600", lineHeight: 21.6, wordWrap: "break-word" }}>
            Диван «Линия»
          </div>
          <div style={{ left: 110, top: 41, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            230 × 95 × 82 см · шалфей
          </div>
          <div style={{ left: 110, top: 62, position: "absolute", color: "#285C48", fontSize: 10, fontFamily: "Inter", fontWeight: "500", lineHeight: 13.5, wordWrap: "break-word" }}>
            {"✓  Подходит для гостиной"}
          </div>
        </div>

        <div style={{ width: 350, height: 37, left: 20, top: 108, position: "absolute", background: "#E6EBDE", overflow: "hidden", borderRadius: 11 }}>
          <div style={{ width: 172, height: 31, left: 3, top: 3, position: "absolute", background: "white", overflow: "hidden", borderRadius: 9 }}>
            <div style={{ left: 36, top: 8, position: "absolute", color: "#285C48", fontSize: 11, fontFamily: "Inter", fontWeight: "600", lineHeight: 14.85, wordWrap: "break-word" }}>
              Поставщики · 2
            </div>
          </div>
          <div style={{ left: 208, top: 11, position: "absolute", color: "#758079", fontSize: 11, fontFamily: "Inter", fontWeight: "500", lineHeight: 14.85, wordWrap: "break-word" }}>
            Характеристики
          </div>
        </div>

        <div style={{ width: 350, height: 306, left: 20, top: 163, position: "absolute", background: "white", overflow: "hidden", borderRadius: 15 }}>
          <div style={{ width: 111, height: 306, left: 124, top: 0, position: "absolute", background: "#EAF1DF" }} />
          <div style={{ left: 12, top: 19, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "500", lineHeight: 13.5, wordWrap: "break-word" }}>
            Условия
          </div>
          <div style={{ left: 143, top: 16, position: "absolute", color: "#285C48", fontSize: 14, fontFamily: "Inter", fontWeight: "600", lineHeight: 18.9, wordWrap: "break-word" }}>
            FORMA
          </div>
          <div style={{ left: 245, top: 19, position: "absolute", color: "#202D28", fontSize: 10, fontFamily: "Inter", fontWeight: "600", lineHeight: 13.5, wordWrap: "break-word" }}>
            МебельМаркет
          </div>
          <div style={{ left: 143, top: 39, position: "absolute", color: "#698250", fontSize: 9, fontFamily: "Inter", fontWeight: "500", lineHeight: 12.15, wordWrap: "break-word" }}>
            Выгоднее
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 61, position: "absolute", background: "#E0E7D7" }} />

          <div style={{ left: 12, top: 70, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Цена
          </div>
          <div style={{ width: 96, height: 17, left: 132, top: 69, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "500", lineHeight: 16.2, wordWrap: "break-word" }}>
            49 900 ₽
          </div>
          <div style={{ width: 101, height: 17, left: 241, top: 69, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "400", lineHeight: 16.2, wordWrap: "break-word" }}>
            52 500 ₽
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 96, position: "absolute", background: "#E0E7D7" }} />

          <div style={{ left: 12, top: 105, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Доставка
          </div>
          <div style={{ width: 96, height: 17, left: 132, top: 104, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "500", lineHeight: 16.2, wordWrap: "break-word" }}>
            1 900 ₽
          </div>
          <div style={{ width: 101, height: 17, left: 241, top: 104, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "400", lineHeight: 16.2, wordWrap: "break-word" }}>
            990 ₽
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 131, position: "absolute", background: "#E0E7D7" }} />

          <div style={{ left: 12, top: 140, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Срок
          </div>
          <div style={{ width: 96, height: 17, left: 132, top: 139, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "500", lineHeight: 16.2, wordWrap: "break-word" }}>
            5–7 дней
          </div>
          <div style={{ width: 101, height: 17, left: 241, top: 139, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "400", lineHeight: 16.2, wordWrap: "break-word" }}>
            10–14 дней
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 166, position: "absolute", background: "#E0E7D7" }} />

          <div style={{ left: 12, top: 175, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Гарантия
          </div>
          <div style={{ width: 96, height: 17, left: 132, top: 174, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "500", lineHeight: 16.2, wordWrap: "break-word" }}>
            24 мес.
          </div>
          <div style={{ width: 101, height: 17, left: 241, top: 174, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "400", lineHeight: 16.2, wordWrap: "break-word" }}>
            18 мес.
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 201, position: "absolute", background: "#E0E7D7" }} />

          <div style={{ left: 12, top: 210, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Оплата по счёту
          </div>
          <div style={{ width: 96, height: 17, left: 132, top: 209, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "500", lineHeight: 16.2, wordWrap: "break-word" }}>
            Да
          </div>
          <div style={{ width: 101, height: 17, left: 241, top: 209, position: "absolute", textAlign: "center", color: "#202D28", fontSize: 12, fontFamily: "Inter", fontWeight: "400", lineHeight: 16.2, wordWrap: "break-word" }}>
            Да
          </div>
          <div style={{ width: 326, height: 1, left: 12, top: 246, position: "absolute", background: "#D7E0CD" }} />

          <div style={{ left: 12, top: 265, position: "absolute", color: "#202D28", fontSize: 11, fontFamily: "Inter", fontWeight: "600", lineHeight: 14.85, wordWrap: "break-word" }}>
            С доставкой
          </div>
          <div style={{ left: 133, top: 263, position: "absolute", color: "#285C48", fontSize: 15, fontFamily: "Inter", fontWeight: "600", lineHeight: 20.25, wordWrap: "break-word" }}>
            51 800 ₽
          </div>
          <div style={{ left: 245, top: 265, position: "absolute", color: "#202D28", fontSize: 13, fontFamily: "Inter", fontWeight: "600", lineHeight: 17.55, wordWrap: "break-word" }}>
            53 490 ₽
          </div>
        </div>

        <div style={{ width: 350, height: 54, left: 20, top: 485, position: "absolute", background: "#E9EFDD", overflow: "hidden", borderRadius: 12 }}>
          <div style={{ left: 13, top: 9, position: "absolute", color: "#285C48", fontSize: 14, fontFamily: "Inter", fontWeight: "600", lineHeight: 18.9, wordWrap: "break-word" }}>
            Экономия 1 690 ₽ с FORMA
          </div>
          <div style={{ left: 13, top: 33, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
            Цена и доставка учтены вместе
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("estimate")}
          style={{ width: 350, height: 49, left: 20, top: 559, position: "absolute", background: "#285C48", overflow: "hidden", borderRadius: 14, border: 0, padding: 0 }}
        >
          <span style={{ left: 109, top: 15, position: "absolute", color: "white", fontSize: 14, fontFamily: "Inter", fontWeight: "600", lineHeight: 18.9, wordWrap: "break-word" }}>
            Выбрать FORMA
          </span>
        </button>

        <div style={{ left: 80, top: 625, position: "absolute", color: "#758079", fontSize: 10, fontFamily: "Inter", fontWeight: "400", lineHeight: 13.5, wordWrap: "break-word" }}>
          Цены и условия — пример наполнения
        </div>
      </div>

      <div style={{ width: 134, height: 4, left: 128, top: 832, position: "absolute", background: "#202D28", borderRadius: 2 }} />
    </div>
  );
}
