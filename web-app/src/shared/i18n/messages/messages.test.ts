import { describe, expect, it } from "vitest";
import { en } from "./en";
import { ru } from "./ru";
import { uz } from "./uz";

interface Dictionary {
  readonly [key: string]: Dictionary | string;
}

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g;
const PLURAL_SUFFIX = /_(one|few|many|other)$/;
/**
 * Узбекская латиница по новому алфавиту (12.2026): Ö ö, Ğ ğ, Ş ş, Ç ç вместо Oʻ, Gʻ, Sh, Ch; тутуқ белгиси — ʼ
 * (U+02BC). Старые буквы, ʻ (U+02BB), ASCII-апостроф, гравис и типографские кавычки — ошибка.
 */
const WRONG_APOSTROPHE = /[ʻ'`´‘’]/;
/** Старые диграфы Sh/Ch (подстановки `{{…}}` из проверки убираются). */
const OLD_DIGRAPH = /[sScC][hH]/;
const PLACEHOLDERS = /\{\{[^}]*\}\}/g;
const CYRILLIC = /[А-Яа-яЁё]/;

function flatten(node: Dictionary, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${name}` : name;
    if (typeof value === "string") out.set(path, value);
    else for (const [key, text] of flatten(value, path)) out.set(key, text);
  }
  return out;
}

const placeholders = (text: string) =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "").sort();

const flatRu = flatten(ru);
const translations = [
  ["uz", flatten(uz)],
  ["en", flatten(en)],
] as const;

describe("Mini App messages in three languages (WA-4.09)", () => {
  it("no empty strings", () => {
    for (const map of [flatRu, ...translations.map(([, m]) => m)]) {
      for (const [key, text] of map)
        expect({ key, empty: text.trim() === "" }).toEqual({ key, empty: false });
    }
  });

  it("placeholders match ru", () => {
    for (const [lang, map] of translations) {
      for (const [key, text] of map) {
        expect({ lang, key, vars: placeholders(text) }).toEqual({
          lang,
          key,
          vars: placeholders(flatRu.get(key) ?? ""),
        });
      }
    }
  });

  it("plural forms all use {{count}}", () => {
    for (const map of [flatRu, ...translations.map(([, m]) => m)]) {
      for (const [key, text] of map) {
        if (PLURAL_SUFFIX.test(key) && map.has(key.replace(PLURAL_SUFFIX, "_one")))
          expect({ key, count: text.includes("{{count}}") }).toEqual({ key, count: true });
      }
    }
  });

  it("uz and en are not left in Cyrillic", () => {
    for (const [lang, map] of translations) {
      for (const [key, text] of map) {
        expect({ lang, key, cyrillic: CYRILLIC.test(text) }).toEqual({
          lang,
          key,
          cyrillic: false,
        });
      }
    }
  });

  it("uz uses the new letters Ö Ğ Ş Ç and ʼ (U+02BC): no oʻ/gʻ, sh/ch or other apostrophes", () => {
    for (const [key, text] of flatten(uz)) {
      expect({
        key,
        bad: WRONG_APOSTROPHE.test(text) || OLD_DIGRAPH.test(text.replace(PLACEHOLDERS, "")),
      }).toEqual({ key, bad: false });
    }
  });
});
