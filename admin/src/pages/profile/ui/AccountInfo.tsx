import { GroupList, GroupListItem, GroupListTitle } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionNames } from "@/entities/region";
import { useSession } from "@/entities/session";
import { useLocale } from "@/shared/i18n";

/** «Учётная запись»: почта, логин, роль и регионы. Менять их может только суперадмин (подсказка под списком). */
export function AccountInfo() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const regions = me.all_regions ? t("region.all") : regionNames(me.regions, locale);

  const rows = [
    { key: "email", label: t("profile.email"), value: me.email },
    { key: "login", label: t("common.login"), value: me.login },
    { key: "role", label: t("profile.role"), value: t(`roles.${me.role}`) },
    { key: "regions", label: t("profile.regions"), value: regions },
  ];

  return (
    <section aria-labelledby="account-title">
      <GroupListTitle id="account-title">{t("profile.account")}</GroupListTitle>
      <GroupList>
        {rows.map((row) => (
          <GroupListItem
            key={row.key}
            title={<span className="break-words">{row.value}</span>}
            meta={row.label}
          />
        ))}
      </GroupList>
      <p className="mt-2 text-label text-text-secondary">{t("profile.account_note")}</p>
    </section>
  );
}
