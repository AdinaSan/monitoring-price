import { GroupList, GroupListItem, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { TASK_TAG } from "@/entities/dashboard";
import { useOperatorMarkets } from "@/entities/operator";
import type { Operator } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { amount } from "@/shared/lib/format-values";
import { MetaParts, QueryErrorState, RowsSkeleton } from "@/shared/ui";

/**
 * Маркеты оператора в последнем сборе — когда в идущих сборах у него ничего нет: только посмотреть,
 * что он собрал, и перейти в «Проверку». Не собирал ничего — блока нет.
 */
export function LastCollection({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { data, error, isPending, refetch } = useOperatorMarkets(operator.id);

  if (isPending) return <RowsSkeleton rows={3} />;
  if (error) return <QueryErrorState error={error} onRetry={() => void refetch()} />;
  if (data.wave === null || data.items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-label text-text-secondary">
        {t("operator_profile.markets_last", { number: data.wave.number })}
      </h3>
      <GroupList variant="outline">
        {data.items.map((market) => (
          <GroupListItem
            key={market.task_id}
            asChild
            chevron
            title={`${market.store.chain_name} · ${market.store.name}`}
            meta={
              <MetaParts
                parts={[
                  market.basket.code,
                  market.assignment_kind
                    ? t(`operator_profile.kind_${market.assignment_kind}`)
                    : null,
                  t("operator_profile.markets_rows", {
                    marked: amount(market.rows_marked, locale),
                    total: amount(market.rows_total, locale),
                  }),
                ]}
              />
            }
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
    </div>
  );
}
