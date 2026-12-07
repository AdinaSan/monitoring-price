import ru from "./locales/ru.json";
import uz from "./locales/uz.json";
import en from "./locales/en.json";
import type { Locale } from "./locale";

/** Shape of the dictionary, taken from the Russian source file (the master). */
export type Messages = typeof ru;

type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : T[K] extends object
      ? Leaves<T[K], `${Prefix}${K}.`>
      : never;
}[keyof T & string];

type AllLeaves = Leaves<Messages>;

/** A plural variant "X_one" / "X_few" / "X_many" / "X_other" whose base "X_one" exists. */
type PluralVariant<K> = K extends `${infer Base}_${"one" | "few" | "many" | "other"}`
  ? `${Base}_one` extends AllLeaves
    ? K
    : never
  : never;

/** The base name of a plural group, e.g. "review.unchecked_left" (from "review.unchecked_left_one"). */
type PluralBase<K> = K extends `${infer Base}_one`
  ? `${Base}_one` extends AllLeaves
    ? Base
    : never
  : never;

/**
 * Dotted path to every translation key, e.g. "common.search", "promo.m_card" or
 * "review.unchecked_left" (a plural group, passed with `count`). Plural variants
 * are not keys of their own.
 */
export type TranslationKey = Exclude<AllLeaves, PluralVariant<AllLeaves>> | PluralBase<AllLeaves>;

/** Any nested dictionary of strings. Exact key parity is checked by locales.test.ts. */
interface Dictionary {
  readonly [group: string]: Dictionary | string;
}

/**
 * Dictionaries per locale. Languages may have different plural forms
 * (e.g. ru has _few/_many), so the key set is verified by the parity test
 * rather than by the type system.
 */
export const resources = { ru, uz, en } satisfies Record<Locale, Dictionary>;

export * from "./locale";
export * from "./format";
export * from "./statuses";
