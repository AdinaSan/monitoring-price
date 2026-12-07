import { readFileSync } from "node:fs";

/** Токен дизайн-системы: имя CSS-переменной без `--`, значение и назначение. */
export interface Token {
  readonly name: string;
  readonly value: string;
  readonly usage?: string;
}

export interface TypeStyle {
  readonly name: string;
  readonly fontSize: string;
  readonly lineHeight: string;
  readonly fontWeight: number;
  readonly letterSpacing?: string;
  readonly usage?: string;
}

interface DesignTokensFile {
  readonly color: { readonly tokens: readonly Token[] };
  readonly type: {
    readonly families: { readonly sans: string; readonly mono: string; readonly display: string };
    readonly groups: readonly { readonly styles: readonly TypeStyle[] }[];
  };
  readonly spacing: { readonly tokens: readonly Token[] };
  readonly radius: { readonly tokens: readonly Token[] };
}

interface KitTokensFile {
  readonly size: readonly Token[];
  readonly breakpoint: readonly Token[];
  readonly mobileBreakpoint: string;
}

export interface TokenSource {
  readonly colors: readonly Token[];
  readonly spacing: readonly Token[];
  readonly radius: readonly Token[];
  readonly typeStyles: readonly TypeStyle[];
  readonly fontSans: string;
  /** Моноширинный — формулы метрик (AD-5.11). */
  readonly fontMono: string;
  /** Акцентный Display — Korzinka UZ (заголовки, промо). */
  readonly fontDisplay: string;
  readonly sizes: readonly Token[];
  readonly breakpoints: readonly Token[];
  readonly mobileBreakpoint: string;
}

// Доверенные JSON из репозитория (design/kit tokens): JSON.parse возвращает any, форма описана интерфейсами выше.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
function readJson<T>(path: string): T {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- см. комментарий к readJson
  const parsed: T = JSON.parse(readFileSync(path, "utf8"));
  return parsed;
}

export function loadTokens(designPath: string, kitPath: string): TokenSource {
  const design = readJson<DesignTokensFile>(designPath);
  const kit = readJson<KitTokensFile>(kitPath);
  return {
    colors: design.color.tokens,
    spacing: design.spacing.tokens,
    radius: design.radius.tokens,
    typeStyles: design.type.groups.flatMap((group) => group.styles),
    fontSans: design.type.families.sans,
    fontMono: design.type.families.mono,
    fontDisplay: design.type.families.display,
    sizes: kit.size,
    breakpoints: kit.breakpoint,
    mobileBreakpoint: kit.mobileBreakpoint,
  };
}

const REFERENCE = /^\{(.+)\}$/;

/** `{neutral-95}` → `var(--neutral-95)`; иначе значение как есть. */
export function toCssValue(value: string): string {
  const match = REFERENCE.exec(value);
  return match ? `var(--${match[1]})` : value;
}

/** Разворачивает ссылки `{name}` в конечное значение (для TS-экспорта). */
export function resolveValue(value: string, all: readonly Token[]): string {
  const match = REFERENCE.exec(value);
  if (!match) return value;
  const target = all.find((token) => token.name === match[1]);
  if (!target) throw new Error(`Unknown token reference: ${value}`);
  return resolveValue(target.value, all);
}

export function comment(usage: string | undefined): string {
  return usage ? ` /* ${usage.replaceAll("*/", "* /")} */` : "";
}
