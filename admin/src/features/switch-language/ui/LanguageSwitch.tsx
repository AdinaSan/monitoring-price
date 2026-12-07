import { LangSwitch } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { LOCALE_OPTIONS } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";

/** Переключатель языка Ru / Uz / En; выбор сохраняется в localStorage. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { locale, setLocale } = useLocale();
  return (
    <LangSwitch
      options={LOCALE_OPTIONS}
      value={locale}
      onValueChange={setLocale}
      aria-label={t("common.language")}
      className={className}
    />
  );
}
