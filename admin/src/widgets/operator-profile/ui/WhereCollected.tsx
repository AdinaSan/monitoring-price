import { formatDuration } from "@pm/i18n";
import { Card, CardHeader } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OperatorStats } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const PERCENT = 100;
const SECONDS_PER_MINUTE = 60;

/** «Где собирал»: до 10 маркетов с наибольшим числом визитов, полоса — доля от самого частого. */
export function WhereCollected({ stores }: { stores: OperatorStats["stores"] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const peak = Math.max(1, ...stores.map((item) => item.visits));
  return (
    <Card className="gap-3 p-4">
      <CardHeader>
        <h3 className="text-body-strong">{t("operator_profile.chart_where")}</h3>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {stores.map((item) => (
          <li key={item.store.id} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-label">
              <span className="min-w-0 break-words">
                {item.store.chain_name} · {item.store.name}
              </span>
              <span className="shrink-0 text-text-secondary tnum">
                {t("operator_profile.where_value", {
                  visits: item.visits,
                  time: formatDuration(item.visit_minutes_total * SECONDS_PER_MINUTE, locale),
                })}
              </span>
            </div>
            <div aria-hidden className="h-2 rounded-tag bg-surface-2">
              <div
                className="h-2 rounded-tag bg-chart-2"
                style={{ width: `${(item.visits / peak) * PERCENT}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
