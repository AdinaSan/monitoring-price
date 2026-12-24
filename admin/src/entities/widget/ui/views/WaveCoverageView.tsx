import { formatNumber, formatPercent, marketStatusLabelKey } from "@pm/i18n";
import { ProgressBar, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { WaveCoverageWidget } from "@/shared/api";
import { TASK_STATUS_ORDER, TASK_TAG } from "@/entities/dashboard";
import { useLocale } from "@/shared/i18n";
import { waveCaptions } from "../../model/wave-captions";
import { KpiRow } from "../parts/KpiRow";
import { ScrollList } from "../parts/ScrollList";

const PERCENT_DIGITS = 1;

/** «Покрытие волны»: сколько заданий собрано и утверждено — всего, по статусам и по корзинам. */
export function WaveCoverageView({ data }: { data: WaveCoverageWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const percent = (value: number | null) =>
    value === null ? "—" : formatPercent(value, locale, value % 1 === 0 ? 0 : PERCENT_DIGITS);
  const captionOf = waveCaptions(data.baskets, locale);

  return (
    <div className="flex grow flex-col gap-4">
      <KpiRow
        items={[
          {
            key: "collected",
            label: t("widgets.view.collected"),
            value: percent(data.collected_percent),
          },
          {
            key: "approved",
            label: t("widgets.view.approved"),
            value: percent(data.approved_percent),
          },
        ]}
      />
      <span className="text-body text-text-secondary">
        {t("dashboard_screen.coverage_summary", { stores: data.stores, tasks: data.tasks.total })}
      </span>
      <ScrollList label={t("widgets.wave_coverage.title")}>
        {data.baskets.map((item) => (
          <ProgressBar
            key={item.wave_id}
            value={item.collected_percent ?? 0}
            aria-label={captionOf(item)}
            label={`${captionOf(item)} · ${percent(item.collected_percent)}`}
          />
        ))}
        <ul
          aria-label={t("widgets.wave_coverage.title")}
          className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-6"
        >
          {TASK_STATUS_ORDER.filter((status) => data.tasks[status] > 0).map((status) => (
            <li
              key={status}
              className="flex items-center justify-between gap-2 border-b border-border py-2"
            >
              <StatusTag status={TASK_TAG[status]}>{t(marketStatusLabelKey(status))}</StatusTag>
              <span className="text-body-strong tnum">
                {formatNumber(data.tasks[status], locale)}
              </span>
            </li>
          ))}
        </ul>
      </ScrollList>
    </div>
  );
}
