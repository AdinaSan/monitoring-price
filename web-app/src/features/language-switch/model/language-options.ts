import type { LangOption } from "@pm/ui";
import type { Locale } from "@pm/i18n";

/**
 * Варианты переключателя языка. Подписи — короткие коды из макета («Ru Uz En»), названия для скринридера —
 * на самом языке, поэтому не переводятся и не зависят от текущего языка интерфейса.
 */
export const LANGUAGE_OPTIONS: readonly LangOption<Locale>[] = [
  { value: "ru", label: "Ru", ariaLabel: "Русский" },
  { value: "uz", label: "Uz", ariaLabel: "Oʻzbekcha" },
  { value: "en", label: "En", ariaLabel: "English" },
];
