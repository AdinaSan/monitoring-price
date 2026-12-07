import { defineConfig } from "eslint/config";
import { typed, node } from "@pm/eslint-config";

export default defineConfig([...typed({ tsconfigRootDir: import.meta.dirname }), node]);
