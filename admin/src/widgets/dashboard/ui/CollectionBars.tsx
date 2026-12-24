import { formatDate } from "@pm/i18n";
import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { DashboardCollectionDay } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { type SeriesBasket, seriesClass } from "../model/basket-series";

const PERCENT = 100;
/** Столбец не шире `thumb-lg` (64px): один день сбора не растягивается на всю карточку. */
const BAR_CLASS = "w-full max-w-thumb-lg";

interface CollectionBarsProps {
  days: readonly DashboardCollectionDay[];
  baskets: readonly SeriesBasket[];
}

/** Столбцы «Сбор по дням волны»: стопка по корзинам, будущие дни пустые; высота — доля от самого полного дня. */
export function CollectionBars({ days, baskets }: CollectionBarsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const peak = Math.max(1, ...days.map((day) => day.total));
  const percent = (part: number, whole: number) => `${(part / whole) * PERCENT}%`;
  return (
    <ol
      aria-label={t("dashboard_screen.chart_aria")}
      className="grid h-full min-h-56 auto-cols-fr grid-flow-col items-end gap-2 sm:gap-3"
    >
      {days.map((day, index) => {
        const label = formatDate(`${day.date}T12:00:00+05:00`, locale);
        return (
          <li
            key={day.date}
            aria-label={t("dashboard_screen.day_rows", { day: label, count: day.total })}
            className="flex h-full min-w-0 flex-col justify-end gap-1"
          >
            <div
              className={cn(
                "mx-auto flex min-h-0 flex-col-reverse justify-start gap-0.5",
                BAR_CLASS,
              )}
              style={{ height: percent(day.total, peak) }}
            >
              {day.by_basket.map((part) => {
                const index = baskets.findIndex((basket) => basket.id === part.basket_id);
                return (
                  <div
                    key={part.basket_id}
                    className={cn("last:rounded-t-tag", seriesClass(index))}
                    style={{ height: percent(part.rows, day.total) }}
                  />
                );
              })}
            </div>
            <span
              aria-hidden
              className={cn(
                "truncate text-center text-caption text-text-secondary",
                day.is_today && "text-body-strong text-ink",
                index % 2 === 1 && "max-sm:invisible",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
