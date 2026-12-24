import {
  Segment,
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { sheetLabel } from "../model/file-names";
import { IMPORT_ROW_FILTERS, type ImportRowFilter } from "@/shared/api";
import { ListPagination, QueryErrorState } from "@/shared/ui";
import type { ImportRowAction } from "@/shared/api";
import type { ImportRowView, ImportView } from "../model/import-view";
import { ImportRowIssues } from "./ImportRowIssues";
import { ImportRowValues } from "./ImportRowValues";

const ACTION_TAG = {
  create: "promo",
  update: "in-progress",
  unchanged: "unchecked",
  invalid: "error",
} as const satisfies Record<ImportRowAction, "promo" | "in-progress" | "unchecked" | "error">;

function ActionTag({ action }: { action: ImportRowAction }) {
  const { t } = useTranslation();
  return (
    <StatusTag status={ACTION_TAG[action]} icon={false}>
      {t(`xlsx_import.action_${action}`)}
    </StatusTag>
  );
}

/** Номер строки; у файла из двух листов — с именем листа. */
function RowPlace({ row }: { row: ImportRowView }) {
  const { t } = useTranslation();
  return (
    <>
      {row.rowNumber}
      {row.pricing ? (
        <span className="block text-label text-text-secondary">
          {sheetLabel(t, row.pricing.sheet)}
        </span>
      ) : null}
    </>
  );
}

function RowTitle({ row }: { row: ImportRowView }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-body-strong break-words">{row.title}</span>
      {row.key ? <span className="text-label text-text-secondary tnum">{row.key}</span> : null}
      <ImportRowValues row={row} />
    </div>
  );
}

interface ImportRowsSectionProps {
  view: ImportView;
  filter: ImportRowFilter;
  onFilter: (filter: ImportRowFilter) => void;
  onPage: (page: number) => void;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
}

/** Отчёт по строкам: фильтр все / ошибки / предупреждения, таблица (карточки на телефоне), пагинация. */
export function ImportRowsSection({
  view,
  filter,
  onFilter,
  onPage,
  isFetching,
  error,
  onRetry,
}: ImportRowsSectionProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { counts } = view;
  const counters: Record<ImportRowFilter, number> = {
    all: counts.rows_total,
    errors: counts.rows_with_errors,
    warnings: counts.rows_with_warnings,
  };
  return (
    <section className="flex flex-col gap-3" aria-label={t("xlsx_import.rows_title")}>
      <h3 className="text-body-strong">{t("xlsx_import.rows_title")}</h3>
      <Segment
        aria-label={t("xlsx_import.rows_filter")}
        value={filter}
        onValueChange={onFilter}
        layout={isMobile ? "block" : "inline"}
        options={IMPORT_ROW_FILTERS.map((value) => ({
          value,
          label: t(`xlsx_import.filter_${value}`),
          count: counters[value],
        }))}
      />
      {error ? <QueryErrorState error={error} onRetry={onRetry} /> : null}
      {view.rows.length === 0 ? (
        <p className="text-body text-text-secondary">{t("xlsx_import.rows_empty")}</p>
      ) : isMobile ? (
        <ul aria-busy={isFetching} className="flex flex-col gap-3">
          {view.rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-label text-text-secondary">
                  {row.pricing ? `${sheetLabel(t, row.pricing.sheet)} · ` : null}
                  {t("xlsx_import.row_number", { row: row.rowNumber })}
                </span>
                <ActionTag action={row.action} />
              </div>
              <RowTitle row={row} />
              <ImportRowIssues rowNumber={row.rowNumber} issues={row.issues} />
            </li>
          ))}
        </ul>
      ) : (
        <TableCard aria-busy={isFetching}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("xlsx_import.col_row")}</TableHead>
                <TableHead>{t("xlsx_import.col_item")}</TableHead>
                <TableHead>{t("xlsx_import.col_action")}</TableHead>
                <TableHead>{t("xlsx_import.col_issues")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell numeric>
                    <RowPlace row={row} />
                  </TableCell>
                  <TableCell>
                    <RowTitle row={row} />
                  </TableCell>
                  <TableCell>
                    <ActionTag action={row.action} />
                  </TableCell>
                  <TableCell>
                    <ImportRowIssues rowNumber={row.rowNumber} issues={row.issues} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      <ListPagination meta={view.meta} onPage={onPage} />
    </section>
  );
}
