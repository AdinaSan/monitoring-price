import { formatNumber } from "@pm/i18n";
import { GroupList, GroupListItem, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ROW_TAG } from "@/entities/review";
import type { DashboardRowProgress } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

type BreakdownStatus = "office_checked" | "attention" | "rework" | "entered" | "not_marked";

/** Строки по статусам: «Внесено» — отмеченные оператором и ещё не проверенные, не попавшие в «Внимание» и «На доработке». */
function breakdown(rows: DashboardRowProgress): readonly [BreakdownStatus, number][] {
  const entered = rows.marked - rows.attention - rows.rework - rows.office_checked;
  return [
    ["office_checked", rows.office_checked],
    ["attention", rows.attention],
    ["rework", rows.rework],
    ["entered", Math.max(entered, 0)],
    ["not_marked", rows.not_marked],
  ];
}

/** Вид «Статус» карточки сбора: счётчики строк по статусам. */
export function StatusBreakdown({ rows }: { rows: DashboardRowProgress }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <GroupList aria-label={t("dashboard_screen.by_status")}>
      {breakdown(rows).map(([status, count]) => (
        <GroupListItem
          key={status}
          title={<StatusTag status={ROW_TAG[status]}>{t(`row_status.${status}`)}</StatusTag>}
          value={formatNumber(count, locale)}
        />
      ))}
    </GroupList>
  );
}
