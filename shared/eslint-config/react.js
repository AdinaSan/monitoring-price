import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import { TS_FILES } from "./base.js";

/** Пресет для React-приложений (Vite): hooks, react-refresh, браузерные глобалы. */
export const react = {
  name: "@pm/eslint-config/react",
  files: TS_FILES,
  extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  languageOptions: {
    globals: globals.browser,
  },
};
