import { formatDate } from "@pm/i18n";
import { appIcons, Card, cn, IconButton, INTL_LOCALE_TAG, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperatorCalendar } from "@/entities/operator";
import type { OperatorCalendarDay } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  daysInMonth,
  isoWeekday,
  monthOf,
  shiftMonth,
  todayInTashkent,
} from "@/shared/lib/iso-date";
import { QueryErrorState } from "@/shared/ui";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

type DayCell = { day: number; info: OperatorCalendarDay | null } | null;

/** Ячейки месяца с понедельника: пустые перед 1-м числом, затем дни с данными визитов (если были). */
function monthCells(month: string, days: readonly OperatorCalendarDay[]): DayCell[] {
  const lead = isoWeekday(`${month}-01`) - 1;
  const byDay = new Map(days.map((item) => [item.date, item]));
  return [
    ...Array.from({ length: lead }, (): DayCell => null),
    ...Array.from({ length: daysInMonth(month) }, (_, index): DayCell => {
      const day = index + 1;
      return { day, info: byDay.get(`${month}-${String(day).padStart(2, "0")}`) ?? null };
    }),
  ];
}

/** «Календарь визитов» (OperatorProfile): дни, когда оператор брал маркет, выделены; месяц листается назад и вперёд. */
export function VisitCalendar({ operatorId }: { operatorId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const currentMonth = monthOf(todayInTashkent());
  const [month, setMonth] = useState(currentMonth);
  const { data, error, isPending, refetch } = useOperatorCalendar(operatorId, month);
  const title = new Intl.DateTimeFormat(INTL_LOCALE_TAG[locale], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

  let body;
  if (isPending) body = <Skeleton className="h-56" />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else {
    body = (
      <div className="flex flex-col gap-1">
        <div aria-hidden className="grid grid-cols-7 text-center">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="py-1 text-caption text-text-secondary">
              {t(`operator_profile.wd_${weekday}`)}
            </span>
          ))}
        </div>
        <ul aria-label={title} className="grid grid-cols-7 gap-y-1 text-center">
          {monthCells(month, data.days).map((cell, index) =>
            cell === null ? (
              <li key={`empty-${String(index)}`} aria-hidden />
            ) : (
              <li
                key={cell.day}
                aria-label={
                  cell.info
                    ? t("operator_profile.calendar_day", {
                        date: formatDate(
                          `${month}-${String(cell.day).padStart(2, "0")}T12:00:00+05:00`,
                          locale,
                        ),
                        visits: cell.info.visits,
                        rows: cell.info.rows_checked,
                      })
                    : undefined
                }
                className={cn(
                  "mx-auto flex size-9 items-center justify-center rounded-pill text-body tnum",
                  cell.info ? "bg-ink text-body-strong text-on-ink" : "text-text-secondary",
                )}
              >
                {cell.day}
              </li>
            ),
          )}
        </ul>
      </div>
    );
  }

  return (
    <Card className="gap-3 p-4 md:p-4">
      <div className="flex items-center justify-between gap-2">
        <IconButton
          icon={appIcons.chevronLeft}
          label={t("operator_profile.calendar_prev")}
          size="md"
          onClick={() => setMonth(shiftMonth(month, -1))}
        />
        <h3 className="text-body-strong first-letter:uppercase">{title}</h3>
        <IconButton
          icon={appIcons.chevronRight}
          label={t("operator_profile.calendar_next")}
          disabled={month >= currentMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        />
      </div>
      {body}
      <p className="flex items-center gap-2 text-caption text-text-secondary">
        <i aria-hidden className="size-3 rounded-pill bg-ink" />
        {t("operator_profile.calendar_legend")}
      </p>
    </Card>
  );
}
