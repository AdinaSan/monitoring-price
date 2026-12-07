import { formatNumber } from "@pm/i18n";
import { Card, CardHeader, CardTitle, CountBadge, Segment } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDashboardAttention } from "@/entities/dashboard";
import type { DashboardQuery } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { ATTENTION_LIMIT } from "../model/use-dashboard-scope";
import { AttentionMarkets, AttentionRows } from "./AttentionLists";

type AttentionTab = "markets" | "rows";

/** «Требуют внимания» (Main): маркеты (просрочен, не собран, на доработке, завис) и строки «Внимание». */
export function AttentionCard({ query, className }: { query: DashboardQuery; className?: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [tab, setTab] = useState<AttentionTab>("markets");
  const { data, error, isPending, refetch } = useDashboardAttention({
    ...query,
    limit: ATTENTION_LIMIT,
  });

  let body;
  if (isPending) body = <RowsSkeleton rows={3} />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else {
    const group = tab === "markets" ? data.markets : data.rows;
    body =
      group.items.length === 0 ? (
        <p className="py-8 text-center text-body text-text-secondary">
          {t("dashboard_screen.attention_none")}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {tab === "markets" ? (
            <AttentionMarkets items={data.markets.items} />
          ) : (
            <AttentionRows items={data.rows.items} />
          )}
          {group.total > group.items.length ? (
            <p className="text-label text-text-secondary">
              {t("dashboard_screen.attention_more", {
                shown: group.items.length,
                total: formatNumber(group.total, locale),
              })}
            </p>
          ) : null}
        </div>
      );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("dashboard_screen.attention_title")}</CardTitle>
        {data ? <CountBadge>{data.markets.total + data.rows.total}</CountBadge> : null}
      </CardHeader>
      <Segment<AttentionTab>
        aria-label={t("dashboard_screen.attention_title")}
        value={tab}
        onValueChange={setTab}
        className="self-start"
        options={[
          {
            value: "markets",
            label: t("dashboard_screen.attention_markets"),
            count: data?.markets.total,
          },
          {
            value: "rows",
            label: t("dashboard_screen.attention_rows"),
            count: data?.rows.total,
          },
        ]}
      />
      {body}
    </Card>
  );
}
