import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { PiValue, SourceTag, type IndexLabels } from "@/entities/price-index";
import { EMPTY_VALUE } from "@/shared/lib/format-values";
import type { MatrixColumn, MatrixRow } from "../model/index-matrix";

export interface MatrixViewProps {
  columns: readonly MatrixColumn[];
  rows: readonly MatrixRow[];
  labels: IndexLabels;
}

/** «Конкурент × корзина» на широком экране: в ячейке PI, смысл, «найдено N из M» и доля аналогов. */
export function BasketIndexesTable({ columns, rows, labels }: MatrixViewProps) {
  const { t } = useTranslation();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("indexes.col_chain")}</TableHead>
            {columns.map((column) => (
              <TableHead key={column.basketId} numeric>
                <span className="flex flex-col items-end gap-1">
                  {labels.basket(column.basketId)}
                  {column.imported ? <SourceTag kind="imported" /> : null}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.chainId ?? ""}>
              <TableCell className="text-body-strong">{labels.chain(row.chainId)}</TableCell>
              {row.cells.map((cell, index) => (
                <TableCell key={columns[index]?.basketId ?? index} numeric className="align-top">
                  {cell ? (
                    <PiValue
                      pi={cell.pi}
                      found={cell.found}
                      total={cell.total}
                      analogShare={cell.analog_share}
                    />
                  ) : (
                    <span className="text-text-secondary" aria-label={t("indexes.not_in_basket")}>
                      {EMPTY_VALUE}
                    </span>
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
