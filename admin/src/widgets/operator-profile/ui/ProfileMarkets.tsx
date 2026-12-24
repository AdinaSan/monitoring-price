import { formatNumber } from "@pm/i18n";
import { GroupList, GroupListItem, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { TASK_TAG } from "@/entities/dashboard";
import { useOperatorMarkets } from "@/entities/operator";
import type { Operator } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";

/** «Маркеты за волну» (OperatorProfile): задания последней волны оператора со статусом и числом отмеченных строк. */
export function ProfileMarkets({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { data, error, isPending, refetch } = useOperatorMarkets(operator.id);

  let body;
  if (isPending) body = <RowsSkeleton rows={3} />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else if (data.wave === null) {
    body = <p className="text-body text-text-secondary">{t("operator_profile.markets_no_wave")}</p>;
  } else if (data.items.length === 0) {
    body = <p className="text-body text-text-secondary">{t("operator_profile.markets_empty")}</p>;
  } else {
    body = (
      <GroupList variant="outline">
        {data.items.map((market) => (
          <GroupListItem
            key={market.task_id}
            asChild
            chevron
            title={`${market.store.chain_name} · ${market.store.name}`}
            meta={[
              market.basket.code,
              market.assignment_kind ? t(`operator_profile.kind_${market.assignment_kind}`) : null,
              t("operator_profile.markets_rows", {
                marked: formatNumber(market.rows_marked, locale),
                total: formatNumber(market.rows_total, locale),
              }),
            ]
              .filter((part) => part !== null)
              .join(" · ")}
            value={
              <StatusTag status={TASK_TAG[market.status]}>
                {t(`market_status.${market.status}`)}
              </StatusTag>
            }
          >
            <Link to={reviewPath(market.wave_id, market.task_id)} />
          </GroupListItem>
        ))}
      </GroupList>
    );
  }

  return (
    <section aria-label={t("operator_profile.markets_title")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-section-title">{t("operator_profile.markets_title")}</h2>
        {data?.wave ? (
          <span className="text-label text-text-secondary">
            {t("operator_profile.markets_wave", { number: data.wave.number })}
          </span>
        ) : null}
      </div>
      {body}
    </section>
  );
}
