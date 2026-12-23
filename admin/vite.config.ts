import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

const CHUNK_SIZE_WARNING_KB = 800;
const DEFAULT_API_PROXY_TARGET = "http://localhost:3000";
const API_PATH_PREFIX = "/api";
/**
 * Библиотеки, которые нужны на каждом экране, — отдельным файлом: при выкладке новой версии он не
 * меняется, и браузер не качает его заново. Тяжёлые библиотеки отдельных экранов сюда не добавляем.
 */
const VENDOR_PACKAGES =
  /node_modules[\\/](react|react-dom|react-router|scheduler|@tanstack|@radix-ui|@floating-ui|i18next|react-i18next|vaul|cmdk|sonner|zod|tailwind-merge)[\\/]/;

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
      // Библиотеки — чанк vendor, код приложения и кит — основной чанк, страницы — ленивые чанки.
      chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB,
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: "vendor", test: VENDOR_PACKAGES }] } },
      },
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
