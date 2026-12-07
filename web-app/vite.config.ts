import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

/** Предупреждение Vite о чанке (КБ, без сжатия); точный бюджет gzip проверяет `scripts/check-bundle-size.ts` (WA-6.02). */
const CHUNK_LIMIT_KB = 1000;

const DEFAULT_API_PROXY_TARGET = "http://localhost:3000";
const API_PATH_PREFIX = "/api";

/** `VITE_API_PROXY_TARGET` читается из .env* (в бандл не попадает: нужен только dev-серверу). */
const apiProxyTarget =
  loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "VITE_").VITE_API_PROXY_TARGET ||
  DEFAULT_API_PROXY_TARGET;

const SRC_DIR = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  devtools: {
    apply: "serve",
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": SRC_DIR },
  },
  build: { chunkSizeWarningLimit: CHUNK_LIMIT_KB },
  server: {
    // Запросы к API идут на тот же origin; адрес backend — VITE_API_PROXY_TARGET (только dev-сервер).
    proxy: { [API_PATH_PREFIX]: { target: apiProxyTarget, changeOrigin: false } },
    // Разрешаем заходить через HTTPS-туннель (cloudflared / ngrok) для проверки в настоящем Telegram.
    allowedHosts: true,
  },
});
