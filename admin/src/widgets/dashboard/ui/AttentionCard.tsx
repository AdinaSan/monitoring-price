import { formatNumber } from "@pm/i18n";
import { Card, CardDescription, CardHeader, CardTitle, Segment } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDashboardAttention } from "@/entities/dashboard";
import type { DashboardAttention, DashboardNow, DashboardNowQuery } from "@/shared/api";
import { DASHBOARD_ATTENTION_LIMIT } from "@/shared/config/dashboard";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { collectedTotals } from "../model/deadline";
import { AttentionMarkets, AttentionRows } from "./AttentionLists";

type AttentionTab = "markets" | "rows";

/** Пока вкладку не выбрали, открыта та, где есть что смотреть. */
function defaultTab({ markets, rows }: DashboardAttention): AttentionTab {
  return markets.total === 0 && rows.total > 0 ? "rows" : "markets";
}

/** Пустой список: замечаний нет совсем, нет только на этой вкладке или ещё ничего не собрано. */
function EmptyText({
  tab,
  data,
  now,
}: {
  tab: AttentionTab;
  data: DashboardAttention;
  now: DashboardNow;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { collected, total } = collectedTotals(now);
  let text;
  if (data.markets.total + data.rows.total > 0) text = t(`dashboard_screen.attention_${tab}_none`);
  else if (collected === 0) text = t("dashboard_screen.attention_none_yet");
  else {
    text = t("dashboard_screen.attention_none", {
      collected: formatNumber(collected, locale),
      total: formatNumber(total, locale),
    });
  }
  return <p className="py-8 text-center text-body text-text-secondary">{text}</p>;
}

interface AttentionCardProps {
  query: DashboardNowQuery;
  now: DashboardNow;
  className?: string;
}

/**
 * «Требуют внимания» (Main) по текущим сборам: маркеты (просрочен, не собран, на доработке, завис)
 * и строки с замечанием — столько же, сколько в одноимённой плитке.
 */
export function AttentionCard({ query, now, className }: AttentionCardProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [chosen, setChosen] = useState<AttentionTab | null>(null);
  const { data, error, isPending, refetch } = useDashboardAttention({
    ...query,
    current: "true",
    limit: DASHBOARD_ATTENTION_LIMIT,
  });
  const tab = chosen ?? (data ? defaultTab(data) : "markets");

  let body;
  if (isPending) body = <RowsSkeleton rows={3} />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else {
    const group = tab === "markets" ? data.markets : data.rows;
    body =
      group.items.length === 0 ? (
        <EmptyText tab={tab} data={data} now={now} />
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
        <CardDescription>{t("dashboard_screen.attention_hint")}</CardDescription>
      </CardHeader>
      <Segment<AttentionTab>
        aria-label={t("dashboard_screen.attention_title")}
        value={tab}
        onValueChange={setChosen}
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
