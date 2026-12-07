import { resolveValue, type Token, type TokenSource } from "./source.ts";

function record(tokens: readonly Token[], all: readonly Token[], prefix = ""): string {
  const rows = tokens.map(
    (t) =>
      `  ${JSON.stringify(t.name.slice(prefix.length))}: ${JSON.stringify(resolveValue(t.value, all))},`,
  );
  return `{\n${rows.join("\n")}\n}`;
}

function px(value: string): number {
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed)) throw new Error(`Not a px value: ${value}`);
  return parsed;
}

/** tokens.ts — значения токенов для JS (графики, SVG-атрибуты, matchMedia). */
export function emitTokensTs(source: TokenSource): string {
  const mobile = source.breakpoints.find((t) => t.name === source.mobileBreakpoint);
  if (!mobile) throw new Error(`Unknown mobileBreakpoint: ${source.mobileBreakpoint}`);
  const typography = source.typeStyles.map(
    (s) =>
      `  ${JSON.stringify(s.name)}: { fontSize: ${JSON.stringify(s.fontSize)}, lineHeight: ${JSON.stringify(s.lineHeight)}, fontWeight: ${s.fontWeight} },`,
  );
  const breakpointsPx = source.breakpoints.map(
    (t) => `  ${JSON.stringify(t.name)}: ${px(t.value)},`,
  );
  return [
    "// @generated scripts/build-tokens.ts — не редактировать вручную.",
    "",
    `export const colors = ${record(source.colors, source.colors)} as const;`,
    "",
    `export const spacing = ${record(source.spacing, source.spacing)} as const;`,
    "",
    `export const radius = ${record(source.radius, source.radius, "radius-")} as const;`,
    "",
    `export const sizes = ${record(source.sizes, source.sizes)} as const;`,
    "",
    `export const typography = {\n${typography.join("\n")}\n} as const;`,
    "",
    `export const fontSans = ${JSON.stringify(source.fontSans)};`,
    `export const fontMono = ${JSON.stringify(source.fontMono)};`,
    `export const fontDisplay = ${JSON.stringify(source.fontDisplay)};`,
    "",
    `export const breakpointsPx = {\n${breakpointsPx.join("\n")}\n} as const;`,
    "",
    "/** Ширина, начиная с которой включается десктопное поведение (Dialog/Popover вместо шторок). */",
    `export const MOBILE_BREAKPOINT_PX = ${px(mobile.value)};`,
    "",
    "export type ColorToken = keyof typeof colors;",
    "export type TypographyToken = keyof typeof typography;",
    "",
  ].join("\n");
}
