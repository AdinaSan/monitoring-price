import tseslint from "typescript-eslint";
import { base, TS_FILES } from "./base.js";

/**
 * Typed-linting слой для TypeScript-проектов: strictTypeChecked + stylisticTypeChecked
 * с projectService (tsconfig находится автоматически, ближайший к файлу).
 * Подключается вместо голого `base` вместе со всеми правилами `base`.
 * Файлы вне tsconfig (если появятся) нужно исключать в самом проекте.
 *
 * @param {{ tsconfigRootDir: string }} options корень проекта (обычно import.meta.dirname).
 */
export const typed = ({ tsconfigRootDir }) => [
  base,
  {
    name: "@pm/eslint-config/typed",
    files: TS_FILES,
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir,
      },
    },
    rules: {
      // Короткие стрелки `() => setOpen(false)` — идиома React-обработчиков и expect(() => fn()).
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      // Числа в шаблонах безопасны и читаемы; остальное (boolean, object, null, undefined) запрещено.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
];
