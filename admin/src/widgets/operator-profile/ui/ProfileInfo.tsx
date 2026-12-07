import { GroupList, GroupListItem, GroupListTitle } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatPhone, useOperatorMarkets } from "@/entities/operator";
import { regionName } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";
import { dateTime, shortDate } from "@/shared/lib/format-values";

/** Текст «Статуса»: в маркете (где), не в сети или неактивен (отвязан). */
function useStatusText(operator: Operator): string | null {
  const { t } = useTranslation();
  const { data } = useOperatorMarkets(operator.id);
  if (operator.status === "disabled") return t("operators.status_inactive");
  if (!data) return null;
  const current = data.current_market;
  return current
    ? t("operator_profile.status_in_market", {
        store: `${current.store.chain_name} · ${current.store.name}`,
        basket: current.basket.code,
      })
    : t("operators.status_offline");
}

/** «Информация» (OperatorProfile): регион, телефон, язык, статус, дата добавления и последний вход. */
export function ProfileInfo({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const status = useStatusText(operator);
  const language = LOCALE_NAMES.find((item) => item.value === operator.language)?.label;
  const rows: readonly [string, ReactNode][] = [
    [t("operator_profile.info_region"), regionName(operator.region, locale)],
    [t("operator_profile.info_phone"), formatPhone(operator.phone)],
    [t("operator_profile.info_language"), language ?? operator.language],
    [t("operator_profile.info_status"), status ?? "…"],
    [t("operator_profile.info_added"), shortDate(operator.created_at, locale)],
    [
      t("operators.col_last_login"),
      operator.last_login_at ? dateTime(operator.last_login_at, locale) : t("operators.never"),
    ],
  ];
  return (
    <section aria-label={t("operator_profile.info_title")}>
      <GroupListTitle>{t("operator_profile.info_title")}</GroupListTitle>
      <GroupList>
        {rows.map(([label, value]) => (
          <GroupListItem key={label} title={value} meta={label} className="items-start" />
        ))}
      </GroupList>
    </section>
  );
}
