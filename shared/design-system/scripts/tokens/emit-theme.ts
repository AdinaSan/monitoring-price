import { type TokenSource } from "./source.ts";

const HEADER = [
  "/* @generated scripts/build-tokens.ts — не редактировать вручную. */",
  "/* Tailwind 4: только токены дизайн-системы. Палитра, радиусы, кегли, шрифты, тени и брейкпоинты Tailwind по умолчанию сброшены. */",
].join("\n");

function line(name: string, value: string): string {
  return `  --${name}: ${value};`;
}

const RESETS = [
  "color",
  "radius",
  "text",
  "font",
  "font-weight",
  "shadow",
  "inset-shadow",
  "drop-shadow",
  "text-shadow",
  "breakpoint",
].map((ns) => `  --${ns}-*: initial;`);

/**
 * theme.css — блок `@theme inline`.
 * Цвета ссылаются на переменные tokens.css (тему можно переопределить на рантайме);
 * радиусы, типографика и размеры — значениями: их имена в Tailwind совпадают с именами
 * токенов (`--radius-tag`, `--text-body`), и ссылка на себя дала бы цикл.
 */
export function emitThemeCss(source: TokenSource): string {
  const spaceUnit = source.spacing.find((t) => t.name === "space-1");
  const tap = source.spacing.find((t) => t.name === "tap-min");
  if (!spaceUnit || !tap) throw new Error("tokens.json: space-1 and tap-min are required");

  const colors = source.colors.map((t) => line(`color-${t.name}`, `var(--${t.name})`));
  const radius = source.radius.map((t) => line(t.name, t.value));
  const sizes = source.sizes.map((t) => line(`spacing-${t.name}`, t.value));
  const breakpoints = source.breakpoints.map((t) => line(`breakpoint-${t.name}`, t.value));
  const type = source.typeStyles.flatMap((s) => [
    line(`text-${s.name}`, s.fontSize),
    line(`text-${s.name}--line-height`, s.lineHeight),
    line(`text-${s.name}--font-weight`, String(s.fontWeight)),
    ...(s.letterSpacing ? [line(`text-${s.name}--letter-spacing`, s.letterSpacing)] : []),
  ]);

  return [
    HEADER,
    "@theme inline {",
    ...RESETS,
    line("color-transparent", "transparent"),
    line("color-current", "currentColor"),
    ...colors,
    line("spacing", spaceUnit.value),
    line("spacing-tap", tap.value),
    ...sizes,
    ...radius,
    line("font-sans", source.fontSans),
    line("font-mono", source.fontMono),
    line("font-display", source.fontDisplay),
    line("font-weight-normal", "400"),
    line("font-weight-bold", "700"),
    ...type,
    ...breakpoints,
    "}",
    "",
  ].join("\n");
}
