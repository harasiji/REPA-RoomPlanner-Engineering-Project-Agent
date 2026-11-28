export function App() {
  return (
    <main className="shell">
      <h1>RoomPlanner</h1>
      <p className="lead">
        Каркас веб-приложения. Сканирование помещения, распознавание мебели и проектирование
        пока не реализованы.
      </p>
      <ul>
        <li>Интерфейс: React + TypeScript + Vite.</li>
        <li>Ядро: Rust, компиляция в WebAssembly.</li>
        <li>Модели: ONNX Runtime Web; веса и ONNX-артефакты в репозитории отсутствуют.</li>
      </ul>
    </main>
  );
}
