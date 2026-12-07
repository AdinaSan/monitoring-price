import {
  Checkbox,
  cn,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { isAcceptable } from "@/entities/review";
import { DeltaText, RowTags } from "./row-cells";
import { useRowFormat } from "./use-row-format";
import type { ReviewRowsProps } from "./rows-props";

/** Таблица строк маркета (десктоп): выбор, наименование и статус, прошлая цена, цена на полке, ±%, фото. */
export function ReviewRowsTable({
  rows,
  selectedId,
  checkedIds,
  onSelect,
  onToggle,
}: ReviewRowsProps) {
  const { t } = useTranslation();
  const format = useRowFormat();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <span className="sr-only">{t("review_screen.select_row")}</span>
            </TableHead>
            <TableHead>{t("review_screen.col_name")}</TableHead>
            <TableHead className="text-right">{t("review_screen.col_last")}</TableHead>
            <TableHead className="text-right">{t("review_screen.col_shelf")}</TableHead>
            <TableHead className="text-right">{t("review_screen.col_delta")}</TableHead>
            <TableHead className="text-right">{t("review_screen.col_photo")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              aria-selected={row.id === selectedId}
              onClick={() => onSelect(row.id)}
              className={cn("cursor-pointer", row.id === selectedId && "bg-surface-2")}
            >
              <TableCell onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  checked={checkedIds.has(row.id)}
                  disabled={!isAcceptable(row)}
                  onCheckedChange={() => onToggle(row.id)}
                  aria-label={row.sku.name}
                />
              </TableCell>
              <TableCell>
                <p className="text-body-strong break-words">{row.sku.name}</p>
                <p className="text-label text-text-secondary tnum">SAP {row.sku.code}</p>
                <RowTags row={row} />
              </TableCell>
              <TableCell numeric className="text-text-secondary">
                {format.money(row.previous_price)}
              </TableCell>
              <TableCell numeric>{format.money(row.shelf_price)}</TableCell>
              <TableCell numeric>
                <DeltaText row={row} />
              </TableCell>
              <TableCell numeric>{row.photos.length}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
