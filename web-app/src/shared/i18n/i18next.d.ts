import type { Messages } from "@pm/i18n";
import type { AppMessages } from "./messages/types";

/** Типизация `t(...)`: общий словарь `@pm/i18n` + строки приложения под ключом `app`. */
type TranslationResource = Messages & { app: AppMessages };

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: TranslationResource };
  }
}
