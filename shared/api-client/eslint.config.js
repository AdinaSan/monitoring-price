import { defineConfig, globalIgnores } from "eslint/config";
import { typed, node } from "@pm/eslint-config";

export default defineConfig([
  globalIgnores(["src/generated/**"]),
  ...typed({ tsconfigRootDir: import.meta.dirname }),
  node,
]);
