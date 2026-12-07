import { DEFAULT_LOCALE, type Locale } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { parseLocale, saveLocale } from "./locale-storage";

/** Текущий язык интерфейса и его смена (с сохранением выбора в localStorage). */
export function useLocale(): { locale: Locale; setLocale: (locale: Locale) => void } {
  const { i18n } = useTranslation();
  const locale = parseLocale(i18n.language) ?? DEFAULT_LOCALE;

  const setLocale = (next: Locale): void => {
    saveLocale(next);
    void i18n.changeLanguage(next);
  };

  return { locale, setLocale };
}
