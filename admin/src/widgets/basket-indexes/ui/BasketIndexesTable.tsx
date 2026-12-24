import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";
import { ChainName, SourceTag, type IndexLabels } from "@/entities/price-index";
import type { MatrixColumn, MatrixRow } from "../model/index-matrix";
import { MatrixCellValue } from "./MatrixCellValue";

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
                  <BasketLink basketId={column.basketId}>
                    {labels.basket(column.basketId)}
                  </BasketLink>
                  {column.imported ? <SourceTag kind="imported" /> : null}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.chainId ?? ""}>
              <TableCell className="text-body-strong">
                <ChainName id={row.chainId} labels={labels} />
              </TableCell>
              {row.cells.map((cell, index) => (
                <TableCell key={columns[index]?.basketId ?? index} numeric className="align-top">
                  <MatrixCellValue cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
