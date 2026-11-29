import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    // ONNX Runtime Web динамически импортирует .mjs из /ort/ с ?import; в dev Vite
    // пытается трансформировать публичный файл и падает. Возвращаем файл как есть.
    {
      name: "serve-ort-public-mjs",
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          const url = request.url;
          if (url !== undefined && url.startsWith("/ort/") && url.includes(".mjs?import")) {
            request.url = url.split("?", 1)[0];
          }
          next();
        });
      },
    },
  ],
  build: {
    target: "es2022",
  },
});
