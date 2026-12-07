import { GroupListTitle, Segment } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";

/**
 * «Язык интерфейса» (MyProfile). В API нет изменения собственного профиля (язык сотрудника меняет только
 * суперадмин через `PATCH /admin/users/{id}`), поэтому выбор хранится в браузере (localStorage);
 * после следующего входа берётся язык из профиля.
 */
export function InterfaceLanguage() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLocale();
  return (
    <section aria-labelledby="language-title">
      <GroupListTitle id="language-title">{t("profile.language")}</GroupListTitle>
      <Segment
        aria-label={t("profile.language")}
        layout="block"
        options={LOCALE_NAMES}
        value={locale}
        onValueChange={setLocale}
      />
      <p className="mt-2 text-label text-text-secondary">{t("profile.language_note")}</p>
    </section>
  );
}
