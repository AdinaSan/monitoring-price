import js from "@eslint/js";
import { builtinRules } from "eslint/use-at-your-own-risk";
import tseslint from "typescript-eslint";

/** Файлы TypeScript, к которым применяется базовый набор правил. */
export const TS_FILES = ["**/*.{ts,tsx,mts,cts}"];

/** Ориентир размера файла (CLAUDE.md): предупреждение с 250 строк. */
const MAX_LINES_WARN = 250;
/** Жёсткий предел размера файла: ошибка выше 400 строк. */
const MAX_LINES_ERROR = 400;
const LINES_OPTIONS = { skipBlankLines: true, skipComments: true };

/**
 * Базовый набор для всех TypeScript-проектов: js recommended + typescript-eslint strict,
 * запрет any и `as`-приведений (кроме `as const`), единый лимит размера файла.
 *
 * ESLint не даёт подключить одно и то же правило дважды, поэтому «мягкий» порог
 * (warn 250) подключается под именем `limits/max-lines-soft`.
 */
export const base = {
  name: "@pm/eslint-config/base",
  files: TS_FILES,
  extends: [js.configs.recommended, tseslint.configs.strict],
  plugins: {
    limits: { rules: { "max-lines-soft": builtinRules.get("max-lines") } },
  },
  rules: {
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-non-null-assertion": "error",
    // `as const` разрешён всегда, остальные утверждения типов запрещены.
    "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
    "max-lines": ["error", { max: MAX_LINES_ERROR, ...LINES_OPTIONS }],
    "limits/max-lines-soft": ["warn", { max: MAX_LINES_WARN, ...LINES_OPTIONS }],
  },
};
