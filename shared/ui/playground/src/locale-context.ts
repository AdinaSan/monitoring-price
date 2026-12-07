import { createContext, useContext } from "react";
import type { AppLocale } from "../../src";
import { STRINGS, type Strings } from "./strings";

export interface PlaygroundLocale {
  locale: AppLocale;
  t: Strings;
}

export const LocaleContext = createContext<PlaygroundLocale>({ locale: "ru", t: STRINGS.ru });

export function useLocale(): PlaygroundLocale {
  return useContext(LocaleContext);
}
