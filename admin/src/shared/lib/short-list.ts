import type { TFunction } from "i18next";

/** Сколько названий помещается в строку сводки. */
const SHOWN = 3;

/** «Baraka, Havas, Makro, ещё 4»: длинный список в одну строку. */
export function shortList(names: readonly string[], t: TFunction): string {
  const rest = names.length - SHOWN;
  const shown = names.slice(0, SHOWN);
  return (rest > 0 ? [...shown, t("basket_wizard.more", { rest })] : shown).join(", ");
}
