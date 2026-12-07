import { useTranslation } from "react-i18next";
import { LangSwitch } from "@pm/ui";
import { changeLocale } from "@/shared/i18n";
import { useLocale } from "@/shared/i18n/use-locale";
import { useSaveLanguage } from "@/entities/session";
import { haptics } from "@/shared/lib/telegram";
import { LANGUAGE_OPTIONS } from "../model/language-options";

export interface LanguageSwitcherProps {
  className?: string;
}

/**
 * Переключатель языка «Ru Uz En» (макеты Tasks / Main): текстовые кнопки в верхней строке экрана.
 * Выбор применяется сразу, запоминается (CloudStorage → localStorage), сохраняется в профиле оператора (`PUT /app/me/language`) и даёт лёгкий отклик.
 */
export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const saveLanguage = useSaveLanguage();

  return (
    <LangSwitch
      className={className}
      aria-label={t("common.language")}
      options={LANGUAGE_OPTIONS}
      value={locale}
      onValueChange={(next) => {
        haptics.selection();
        void changeLocale(next);
        saveLanguage(next);
      }}
    />
  );
}
