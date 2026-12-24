import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ChainName, type IndexLabels } from "@/entities/price-index";
import { EMPTY_VALUE } from "@/shared/lib/format-values";
import type { ReportRow } from "../model/report-matrix";
import { ReportCellValue } from "./ReportCellValue";

export interface ReportViewProps {
  chainIds: readonly (string | null)[];
  rows: readonly ReportRow[];
  groupTitle: string;
  groupLabel: (group: string | null) => string;
  labels: IndexLabels;
}

/** Отчёт «группа × конкурент» на широком экране. */
export function ReportTable({ chainIds, rows, groupTitle, groupLabel, labels }: ReportViewProps) {
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{groupTitle}</TableHead>
            {chainIds.map((id) => (
              <TableHead key={id ?? ""} numeric>
                <ChainName id={id} labels={labels} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.group ?? ""}>
              <TableCell className="text-body-strong">{groupLabel(row.group)}</TableCell>
              {row.cells.map((cell, index) => (
                <TableCell key={chainIds[index] ?? index} numeric className="align-top">
                  {cell ? (
                    <ReportCellValue cell={cell} />
                  ) : (
                    <span className="text-text-secondary">{EMPTY_VALUE}</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}

/** Отчёт на телефоне: карточка группы, внутри — конкуренты с PI. */
export function ReportCards({ chainIds, rows, groupLabel, labels }: ReportViewProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3" aria-label={t("indexes.report_title")}>
      {rows.map((row) => (
        <li key={row.group ?? ""} className="rounded-card border border-border bg-surface-1 p-4">
          <h3 className="text-body-strong">{groupLabel(row.group)}</h3>
          <dl className="mt-2 flex flex-col divide-y divide-border">
            {row.cells.map((cell, index) =>
              cell ? (
                <div
                  key={chainIds[index] ?? index}
                  className="flex items-start justify-between gap-3 py-2"
                >
                  <dt className="text-body">
                    <ChainName id={chainIds[index] ?? null} labels={labels} />
                  </dt>
                  <dd className="shrink-0">
                    <ReportCellValue cell={cell} />
                  </dd>
                </div>
              ) : null,
            )}
          </dl>
        </li>
      ))}
    </ul>
  );
}
