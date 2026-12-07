import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

const CHUNK_SIZE_WARNING_KB = 800;
const DEFAULT_API_PROXY_TARGET = "http://localhost:3000";
const API_PATH_PREFIX = "/api";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = new Map(Object.entries(loadEnv(mode, process.cwd(), "VITE_")));
  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: "serve",
    },
    plugins: [react(), tailwindcss()],
    server: {
      // Запросы к API идут на тот же origin (cookie-сессия и заголовок Origin для CSRF-защиты бэкенда);
      // адрес бэкенда — VITE_API_PROXY_TARGET. Origin dev-сервера должен входить в CORS_ORIGINS бэкенда.
      proxy: {
        [API_PATH_PREFIX]: {
          target: env.get("VITE_API_PROXY_TARGET") ?? DEFAULT_API_PROXY_TARGET,
          changeOrigin: false,
        },
      },
    },
    build: {
      // Кит (Radix, vaul, day-picker) и react-dom идут в основном чанке; страницы — отдельными ленивыми чанками.
      chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB,
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      css: false,
    },
    resolve: {
      // `@/…` → `src/…` (тот же алиас в tsconfig.app.json)
      alias: [{ find: /^@\//, replacement: `${srcDir}/` }],
    },
  };
});
