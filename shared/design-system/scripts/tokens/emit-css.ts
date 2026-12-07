import { comment, toCssValue, type TokenSource, type TypeStyle } from "./source.ts";

const HEADER =
  "/* @generated scripts/build-tokens.ts из tokens.json и tokens.kit.json — не редактировать вручную. */";

function shorthand(style: TypeStyle): string {
  return `${style.fontWeight} ${style.fontSize}/${style.lineHeight} var(--font-sans)`;
}

/**
 * tokens.css — CSS-переменные с именами из дизайн-системы (`--ink`, `--space-4`, `--text-body`).
 * Совпадает с docs/Мониторинг цен/tokens.css; классы типографики заменены утилитами Tailwind,
 * @font-face вынесен в fonts.css. Размеры компонентов из tokens.kit.json — с префиксом `--size-`.
 */
export function emitTokensCss(source: TokenSource): string {
  const colors = source.colors.map(
    (t) => `  --${t.name}: ${toCssValue(t.value)};${comment(t.usage)}`,
  );
  const scalars = [...source.spacing, ...source.radius].map(
    (t) => `  --${t.name}: ${t.value};${comment(t.usage)}`,
  );
  const type = source.typeStyles.map(
    (s) => `  --text-${s.name}: ${shorthand(s)};${comment(s.usage)}`,
  );
  const sizes = source.sizes.map((t) => `  --size-${t.name}: ${t.value};${comment(t.usage)}`);
  return [
    HEADER,
    ':root, [data-theme="light"] {',
    ...colors,
    "}",
    ":root {",
    ...scalars,
    `  --font-sans: ${source.fontSans};`,
    `  --font-mono: ${source.fontMono};`,
    `  --font-display: ${source.fontDisplay};`,
    ...type,
    ...sizes,
    "}",
    "",
  ].join("\n");
}
