import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";
import globals from "globals";
import tseslint from "typescript-eslint";
import { TS_FILES } from "./base.js";

/**
 * Пресет для backend (NestJS): typed-linting (strictTypeChecked), Jest-глобалы,
 * Prettier через ESLint. Подключать после `base`.
 *
 * @param {{ tsconfigRootDir: string }} options корень проекта с tsconfig (обычно import.meta.dirname).
 */
export const nest = ({ tsconfigRootDir }) => [
  {
    name: "@pm/eslint-config/nest",
    files: TS_FILES,
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
      sourceType: "module",
      parserOptions: {
        projectService: true,
        tsconfigRootDir,
      },
    },
    rules: {
      "@typescript-eslint/no-extraneous-class": ["error", { allowWithDecorator: true }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // NestJS принимает опции как объектные литералы там, где объявлены классы
      // (NestApplicationOptions и т.п.) — это штатный API фреймворка.
      "@typescript-eslint/no-unsafe-class-instance-assignment": "off",
    },
  },
  {
    files: ["**/*.spec.ts", "test/**/*.ts"],
    rules: {
      "@typescript-eslint/unbound-method": "off",
    },
  },
  eslintPluginPrettierRecommended,
];
