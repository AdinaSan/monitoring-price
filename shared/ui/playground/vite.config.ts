import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

/** Витрина грузит весь кит одним бандлом (react-dom, Radix, vaul, day-picker) — предупреждение о размере не нужно. */
const PLAYGROUND_CHUNK_LIMIT_KB = 800;

// Витрина кита: `bun run dev` / `bun run build` из shared/ui.
export default defineConfig({
  root,
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: PLAYGROUND_CHUNK_LIMIT_KB,
  },
});
