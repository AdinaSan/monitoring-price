import { defineConfig, globalIgnores } from "eslint/config";
import { typed, react, tailwind } from "@pm/eslint-config";

export default defineConfig([
  globalIgnores(["dist", "dist-e2e", "playwright-report", "test-results"]),
  ...typed({ tsconfigRootDir: import.meta.dirname }),
  react,
  tailwind({ entryPoint: "src/app/styles/index.css", rootDir: import.meta.dirname }),
]);
