import { describe, expect, it } from "vitest";
import en from "./locales/en.json";
import ru from "./locales/ru.json";
import uz from "./locales/uz.json";

interface Dictionary {
  readonly [key: string]: Dictionary | string;
}

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g;
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
/**
 * Узбекская латиница по новому алфавиту (12.2026): Ö ö, Ğ ğ, Ş ş, Ç ç вместо Oʻ, Gʻ, Sh, Ch; тутуқ белгиси — ʼ
 * (U+02BC). Старые буквы, ʻ (U+02BB), ASCII-апостроф, гравис и типографские кавычки — ошибка.
 */
const WRONG_APOSTROPHE = /[ʻ'`´‘’]/;
/** Старые диграфы Sh/Ch (подстановки `{{…}}` из проверки убираются). */
const OLD_DIGRAPH = /[sScC][hH]/;
const PLACEHOLDERS = /\{\{[^}]*\}\}/g;
const CYRILLIC = /[А-Яа-яЁё]/;

/**
 * Обязательные формы множественного числа. У ru формы few/many не заводим: i18next берёт для них `_other`,
 * а русские `_other` в словаре безличные («Городов: {{count}}»), поэтому склонение не ломается.
 */
const PLURAL_FORMS = {
  ru: ["one", "other"],
  uz: ["one", "other"],
  en: ["one", "other"],
} as const;
/** Данные-образцы для предпросмотра писем (названия маркетов, имена, товары) остаются кириллицей на любом языке. */
const SAMPLE_DATA_PREFIX = "notif_samples";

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
const flatUz = flatten(uz);
const flatEn = flatten(en);
const translations = [
  ["uz", flatUz],
  ["en", flatEn],
] as const;
const all = [
  ["ru", flatRu],
  ["uz", flatUz],
  ["en", flatEn],
] as const;

describe("Строки админки на трёх языках (AD-6.02)", () => {
  it("нет пустых строк", () => {
    for (const [lang, map] of all) {
      for (const [key, text] of map) {
        expect({ lang, key, empty: text.trim() === "" }).toEqual({ lang, key, empty: false });
      }
    }
  });

  it("плейсхолдеры совпадают с русским", () => {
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

  it("формы множественного числа полные и содержат {{count}}", () => {
    for (const [lang, map] of all) {
      const bases = new Set<string>();
      for (const key of map.keys()) {
        if (key.endsWith("_one")) bases.add(key.replace(PLURAL_SUFFIX, ""));
      }
      for (const base of bases) {
        for (const form of PLURAL_FORMS[lang]) {
          const key = `${base}_${form}`;
          const text = map.get(key);
          expect({ lang, key, present: text !== undefined }).toEqual({
            lang,
            key,
            present: true,
          });
          expect({ lang, key, count: text?.includes("{{count}}") }).toEqual({
            lang,
            key,
            count: true,
          });
        }
      }
    }
  });

  it("uz и en без кириллицы", () => {
    for (const [lang, map] of translations) {
      for (const [key, text] of map) {
        if (key.startsWith(SAMPLE_DATA_PREFIX)) continue;
        expect({ lang, key, cyrillic: CYRILLIC.test(text) }).toEqual({
          lang,
          key,
          cyrillic: false,
        });
      }
    }
  });

  it("uz по новому алфавиту: Ö Ğ Ş Ç и ʼ (U+02BC), без oʻ/gʻ, sh/ch и других апострофов", () => {
    for (const [key, text] of flatUz) {
      expect({
        key,
        bad: WRONG_APOSTROPHE.test(text) || OLD_DIGRAPH.test(text.replace(PLACEHOLDERS, "")),
      }).toEqual({ key, bad: false });
    }
  });
});
