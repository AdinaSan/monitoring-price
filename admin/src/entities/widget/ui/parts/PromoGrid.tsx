import { formatDate } from "@pm/i18n";
import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { CompetitorLink } from "@/entities/link";
import type { AnalyticsWeek, PromoGridRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

type Cell = PromoGridRow["cells"][number];

const CELL_CLASS: Readonly<Record<Cell, string>> = {
  promo: "bg-other-60",
  regular: "bg-surface-3",
  none: "border border-border bg-surface-1",
};
const CELL_LABEL = {
  promo: "widgets.view.cell_promo",
  regular: "widgets.view.cell_regular",
  none: "widgets.view.cell_none",
} as const satisfies Record<Cell, string>;

/** Сетка «сеть × неделя» (макет Widgets, «Промо конкурентов по SKU»): фиолетовая клетка — акция. */
export function PromoGrid({
  weeks,
  rows,
}: {
  weeks: readonly AnalyticsWeek[];
  rows: readonly PromoGridRow[];
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1">
          <caption className="sr-only">{t("widgets.competitor_promos.title")}</caption>
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                {t("widgets.filter.chain_id")}
              </th>
              {weeks.map((week) => (
                <th key={week.starts_at} scope="col" className="sr-only">
                  {formatDate(week.starts_at, locale)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.chain.id}>
                <th
                  scope="row"
                  className="w-28 truncate pr-2 text-left text-label font-normal text-text-secondary"
                >
                  <CompetitorLink name={row.chain.name} />
                </th>
                {row.cells.map((cell, index) => (
                  <td key={weeks[index]?.starts_at ?? index} className="p-0">
                    <span
                      aria-hidden
                      className={cn("block h-5 min-w-3 rounded-tag", CELL_CLASS[cell])}
                    />
                    <span className="sr-only">{t(CELL_LABEL[cell])}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-label text-text-secondary">
        {(["promo", "regular", "none"] as const).map((cell) => (
          <li key={cell} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-tag", CELL_CLASS[cell])} />
            {t(CELL_LABEL[cell])}
          </li>
        ))}
      </ul>
    </div>
  );
}
