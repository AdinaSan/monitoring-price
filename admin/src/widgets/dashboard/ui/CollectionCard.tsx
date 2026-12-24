import { formatNumber } from "@pm/i18n";
import { Card, CardHeader, CardTitle, cn, Segment } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";
import type { DashboardSummary } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { seriesBaskets, seriesClass } from "../model/basket-series";
import { CollectionBars } from "./CollectionBars";
import { StatusBreakdown } from "./StatusBreakdown";

type CollectionView = "days" | "status";

interface CollectionCardProps {
  summary: DashboardSummary;
  className?: string;
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-kpi tnum">{value}</span>
      <span className="text-label text-text-secondary">{label}</span>
    </div>
  );
}

/** «Сбор по дням волны» (Main): вид «Дни» — столбцы по корзинам, вид «Статус» — строки по статусам. */
export function CollectionCard({ summary, className }: CollectionCardProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [view, setView] = useState<CollectionView>("days");
  const baskets = seriesBaskets(summary.wave?.waves ?? []);
  const { collection } = summary;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("dashboard.collect_by_day")}</CardTitle>
        <Segment<CollectionView>
          aria-label={t("dashboard_screen.collection_view")}
          value={view}
          onValueChange={setView}
          options={[
            { value: "days", label: t("dashboard.by_days") },
            { value: "status", label: t("dashboard_screen.by_status") },
          ]}
        />
      </CardHeader>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <Kpi
          value={formatNumber(collection.checked_total, locale)}
          label={t("dashboard_screen.checked")}
        />
        <Kpi
          value={formatNumber(collection.checked_today, locale)}
          label={t("dashboard_screen.checked_today")}
        />
        <ul className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-label">
          {baskets.map((basket, index) => (
            <li key={basket.id} className="flex items-center gap-2">
              <i aria-hidden className={cn("size-3 rounded-tag", seriesClass(index))} />
              <BasketLink basketId={basket.id}>{basket.code}</BasketLink>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-label text-text-secondary">{t("dashboard_screen.rows_hint")}</p>
      {view === "days" ? (
        collection.days.length > 0 ? (
          <div className="flex min-h-56 flex-1 flex-col">
            <CollectionBars days={collection.days} baskets={baskets} />
          </div>
        ) : (
          <p className="text-body text-text-secondary">{t("dashboard_screen.no_collection")}</p>
        )
      ) : (
        <StatusBreakdown rows={summary.rows} />
      )}
    </Card>
  );
}
