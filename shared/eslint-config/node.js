import globals from "globals";
import { TS_FILES } from "./base.js";

/** Пресет для Node-скриптов и утилит без React: Node-глобалы. */
export const node = {
  name: "@pm/eslint-config/node",
  files: TS_FILES,
  languageOptions: {
    globals: globals.node,
  },
};
