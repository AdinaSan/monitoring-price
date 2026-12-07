import { Checkbox, cn } from "@pm/ui";
import { isAcceptable } from "@/entities/review";
import { MetaParts } from "@/shared/ui";
import { DeltaText, RowTags } from "./row-cells";
import { useRowFormat } from "./use-row-format";
import type { ReviewRowsProps } from "./rows-props";

/** Строки маркета карточками (телефон): нажатие открывает панель строки шторкой. */
export function ReviewRowCards({
  rows,
  selectedId,
  checkedIds,
  onSelect,
  onToggle,
}: ReviewRowsProps) {
  const format = useRowFormat();
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li
          key={row.id}
          className={cn(
            "flex items-start gap-3 rounded-card border bg-surface-1 p-3",
            row.id === selectedId ? "border-border-strong" : "border-border",
          )}
        >
          <Checkbox
            className="mt-1"
            checked={checkedIds.has(row.id)}
            disabled={!isAcceptable(row)}
            onCheckedChange={() => onToggle(row.id)}
            aria-label={row.sku.name}
          />
          <button
            type="button"
            className="flex min-w-0 flex-1 flex-col gap-1 text-left"
            onClick={() => onSelect(row.id)}
          >
            <span className="text-body-strong break-words">{row.sku.name}</span>
            <span className="text-label text-text-secondary tnum">
              <MetaParts parts={[`SAP ${row.sku.code}`, format.money(row.previous_price)]} />
            </span>
            <span className="flex items-center gap-2">
              <span className="text-item tnum">{format.money(row.shelf_price)}</span>
              <DeltaText row={row} />
            </span>
            <RowTags row={row} />
          </button>
        </li>
      ))}
    </ul>
  );
}
