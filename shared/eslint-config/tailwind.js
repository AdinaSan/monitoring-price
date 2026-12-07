import betterTailwind from "eslint-plugin-better-tailwindcss";
import { TS_FILES } from "./base.js";

/**
 * Правила про Tailwind-классы. Нужны исходный CSS-вход приложения (`@import "tailwindcss"` +
 * тема + стили UI-кита), чтобы плагин видел токены темы и `@utility` из дизайн-системы.
 *
 * Включено только «неизвестный класс» (error) и «конфликтующие классы» (warn): Tailwind 4 молча
 * игнорирует неизвестные классы, и пропавший стиль (например, safe-area отступ) иначе не заметить.
 *
 * @param {{ entryPoint: string; rootDir: string }} options
 *   entryPoint — путь к CSS-входу относительно rootDir; rootDir — корень проекта (`import.meta.dirname`).
 */
export function tailwind({ entryPoint, rootDir }) {
  return {
    name: "@pm/eslint-config/tailwind",
    files: TS_FILES,
    plugins: { "better-tailwindcss": betterTailwind },
    settings: {
      "better-tailwindcss": {
        entryPoint,
        cwd: rootDir,
      },
    },
    rules: {
      "better-tailwindcss/no-unknown-classes": "error",
      "better-tailwindcss/no-conflicting-classes": "warn",
    },
  };
}
