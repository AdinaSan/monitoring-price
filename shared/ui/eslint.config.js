import { defineConfig, globalIgnores } from "eslint/config";
import { typed, node, react, tailwind } from "@pm/eslint-config";

export default defineConfig([
  globalIgnores(["playground/dist"]),
  ...typed({ tsconfigRootDir: import.meta.dirname }),
  react,
  tailwind({ entryPoint: "playground/src/index.css", rootDir: import.meta.dirname }),
  { ...node, files: ["playground/vite.config.ts", "vitest.config.ts"] },
]);
