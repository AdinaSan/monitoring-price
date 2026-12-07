import { defineConfig, mergeConfig } from "vite";
import viteConfig from "./vite.config.ts";

/** Куда собирается бандл для замеров производительности (в `.gitignore` и в игнорах ESLint). */
export const E2E_BUILD_DIR = "dist-e2e";

/**
 * Боевая сборка (минификация, разбиение по экранам) вместе с dev-моком API: мок включается только при
 * `import.meta.env.DEV`, поэтому для замеров WA-6.02 флаг подменяется. В публикуемую сборку не попадает:
 * обычный `vite build` использует `vite.config.ts`.
 */
export default mergeConfig(
  viteConfig,
  defineConfig({
    define: { "import.meta.env.DEV": "true" },
    build: { outDir: E2E_BUILD_DIR },
  }),
);
