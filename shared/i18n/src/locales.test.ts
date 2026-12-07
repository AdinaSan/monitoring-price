import { describe, expect, test } from "bun:test";
import ru from "./locales/ru.json";
import uz from "./locales/uz.json";
import en from "./locales/en.json";
import {
  DEFAULT_LOCALE,
  LOCALES,
  MARKET_STATUSES,
  ROW_STATUSES,
  marketStatusLabelKey,
  resources,
  rowStatusLabelKey,
  type TranslationKey,
} from "./index";

interface Dictionary {
  readonly [group: string]: Dictionary | string;
}

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g;
const PLURAL_FORM = /^(.+)_(zero|one|two|few|many|other)$/;

/** Flattens nested groups to "group.key" -> value. */
function flatten(node: Dictionary, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${name}` : name;
    if (typeof value === "string") {
      out.set(path, value);
    } else {
      for (const [p, v] of flatten(value, path)) out.set(p, v);
    }
  }
  return out;
}

function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] ?? "").sort();
}

const flatRu = flatten(ru);
const flatUz = flatten(uz);
const flatEn = flatten(en);
const LANG_MAPS: [string, Map<string, string>][] = [
  ["ru", flatRu],
  ["uz", flatUz],
  ["en", flatEn],
];

/**
 * Plural bases: a key "X_one" in ru marks X as a pluralised key. Other keys that
 * merely end in a plural-like word (e.g. "reason_other") are not bases because
 * they have no "_one" sibling.
 */
const PLURAL_BASES = new Set<string>(
  [...flatRu.keys()]
    .map((k) => PLURAL_FORM.exec(k))
    .filter((m): m is RegExpExecArray => m !== null && m[2] === "one")
    .map((m) => m[1] ?? ""),
);

/** Plural forms present for a base in one language. */
function formsOf(map: Map<string, string>, base: string): string[] {
  return [...map.keys()]
    .map((k) => PLURAL_FORM.exec(k))
    .filter((m): m is RegExpExecArray => m !== null && m[1] === base)
    .map((m) => m[2] ?? "")
    .sort();
}

/** Logical keys: plain keys plus one entry per plural base. */
function logicalKeys(map: Map<string, string>): string[] {
  const keys: string[] = [];
  for (const k of map.keys()) {
    const m = PLURAL_FORM.exec(k);
    if (m && PLURAL_BASES.has(m[1] ?? "")) continue;
    keys.push(k);
  }
  return [...keys, ...PLURAL_BASES].sort();
}

const ruLogical = logicalKeys(flatRu);

describe("locale dictionaries", () => {
  test("ru, uz and en have the same logical keys", () => {
    expect(logicalKeys(flatUz)).toEqual(ruLogical);
    expect(logicalKeys(flatEn)).toEqual(ruLogical);
  });

  test("there are 100 logical keys", () => {
    expect(ruLogical.length).toBe(100);
  });

  test("plural forms match Intl.PluralRules categories of each language", () => {
    for (const [lang, map] of LANG_MAPS) {
      const categories = [...new Intl.PluralRules(lang).resolvedOptions().pluralCategories].sort();
      for (const base of PLURAL_BASES) {
        expect({ lang, base, forms: formsOf(map, base) }).toEqual({
          lang,
          base,
          forms: categories,
        });
        expect({ lang, base, plain: map.has(base) }).toEqual({ lang, base, plain: false });
      }
    }
  });

  test("no empty values", () => {
    for (const [lang, map] of LANG_MAPS) {
      for (const [key, value] of map) {
        expect({ lang, key, empty: value.trim() === "" }).toEqual({ lang, key, empty: false });
      }
    }
  });

  test("placeholders match between languages", () => {
    for (const key of ruLogical) {
      if (PLURAL_BASES.has(key)) continue;
      const expected = placeholdersOf(flatRu.get(key) ?? "");
      for (const [lang, map] of LANG_MAPS) {
        const actual = placeholdersOf(map.get(key) ?? "");
        expect({ lang, key, placeholders: actual }).toEqual({ lang, key, placeholders: expected });
      }
    }
  });

  test("every plural form uses exactly {{count}}", () => {
    for (const base of PLURAL_BASES) {
      for (const [lang, map] of LANG_MAPS) {
        for (const form of formsOf(map, base)) {
          const key = `${base}_${form}`;
          expect({ lang, key, placeholders: placeholdersOf(map.get(key) ?? "") }).toEqual({
            lang,
            key,
            placeholders: ["count"],
          });
        }
      }
    }
  });

  test("the known placeholder keys", () => {
    expect(placeholdersOf(flatRu.get("status.released_in") ?? "")).toEqual(["minutes"]);
    expect(placeholdersOf(flatRu.get("review.warn_price") ?? "")).toEqual(["threshold"]);
    expect([...PLURAL_BASES]).toEqual(["review.unchecked_left"]);
  });

  test("analyst_msg was removed", () => {
    expect(ruLogical).not.toContain("review.analyst_msg");
  });

  test("uz follows the new alphabet: Ö Ğ Ş Ç, tutuq ʼ (U+02BC); no oʻ/gʻ, sh/ch or other apostrophes", () => {
    for (const [key, value] of flatUz) {
      const plain = value.replace(PLACEHOLDER, "");
      const bad = /[ʻ'`‘’]/.test(value) || /[sScC][hH]/.test(plain);
      expect({ key, bad }).toEqual({ key, bad: false });
    }
  });
});

describe("statuses", () => {
  test("row_status keys equal the ROW_STATUS values, in the order of the spec", () => {
    expect(Object.keys(ru.row_status)).toEqual([...ROW_STATUSES]);
    expect([...ROW_STATUSES]).toEqual([
      "not_marked",
      "actual",
      "entered",
      "attention",
      "rework",
      "office_checked",
    ]);
  });

  test("market_status keys equal the MARKET_STATUS values, in the order of the spec", () => {
    expect(Object.keys(ru.market_status)).toEqual([...MARKET_STATUSES]);
    expect([...MARKET_STATUSES]).toEqual([
      "not_started",
      "in_progress",
      "collected",
      "rework",
      "approved",
      // Q-08: срок сбора истёк, маркет не взяли (статус системы, не из таблицы ТЗ §7)
      "not_collected",
    ]);
  });

  test("label keys exist in every language", () => {
    const labels = [
      ...ROW_STATUSES.map(rowStatusLabelKey),
      ...MARKET_STATUSES.map(marketStatusLabelKey),
    ];
    for (const [lang, map] of LANG_MAPS) {
      for (const key of labels) {
        expect({ lang, key, has: map.has(key) }).toEqual({ lang, key, has: true });
      }
    }
  });

  test("obsolete design-kit status keys are gone", () => {
    for (const key of [
      "checked",
      "unchecked",
      "inwork",
      "in_progress",
      "not_started",
      "on_review",
    ]) {
      expect(flatRu.has(`status.${key}`)).toBe(false);
    }
  });
});

describe("exports", () => {
  test("TranslationKey accepts existing keys and rejects unknown ones (compile-time)", () => {
    const known: TranslationKey = "common.all";
    const candidate = "common.nope";
    // @ts-expect-error - a plain string is not a TranslationKey
    const typed: TranslationKey = candidate;
    expect(known).toBe("common.all");
    expect(candidate).toBe("common.nope");
    expect(typeof typed).toBe("string");
  });

  test("TranslationKey uses the plural base, not the plural variants", () => {
    const plural: TranslationKey = "review.unchecked_left";
    const reasonOther: TranslationKey = "review.reason_other";
    // @ts-expect-error - plural variants are not keys of their own
    const variant: TranslationKey = "review.unchecked_left_one";
    expect([plural, reasonOther]).toEqual(["review.unchecked_left", "review.reason_other"]);
    expect(typeof variant).toBe("string");
  });

  test("LOCALES and DEFAULT_LOCALE", () => {
    expect([...LOCALES]).toEqual(["ru", "uz", "en"]);
    expect(DEFAULT_LOCALE).toBe("ru");
  });

  test("resources maps each locale to its JSON dictionary", () => {
    expect(resources.ru).toBe(ru);
    expect(resources.uz).toBe(uz);
    expect(resources.en).toBe(en);
  });
});
