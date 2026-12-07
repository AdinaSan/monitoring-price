import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useState } from "react";
import { paths } from "@/app/routes";
import { SkuGroupHeader, SkuRow } from "@/entities/sku";
import { RestActualButton } from "@/features/mark-actual";
import type { ListItem } from "../model/build-list-items";

const ESTIMATE_HEADER_PX = 48;
const ESTIMATE_ROW_PX = 96;
const ESTIMATE_REST_PX = 68;
const OVERSCAN_ITEMS = 8;

const ESTIMATE: Record<ListItem["kind"], number> = {
  header: ESTIMATE_HEADER_PX,
  row: ESTIMATE_ROW_PX,
  rest: ESTIMATE_REST_PX,
};

export interface VirtualSkuListProps {
  taskId: string;
  items: readonly ListItem[];
  /** Адрес с фильтром (`?status=…`), который уходит в ссылку карточки. */
  search: string;
  onMarkRow: (rowId: string) => void;
  onMarkRest: (categoryId: string) => void;
}

/**
 * Виртуализированный список (окно прокручивается целиком, шапка и нижняя панель остаются на месте).
 * Высота строк разная (теги переносятся), поэтому каждая измеряется после показа.
 */
export function VirtualSkuList({
  taskId,
  items,
  search,
  onMarkRow,
  onMarkRest,
}: VirtualSkuListProps) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const virtualizer = useWindowVirtualizer({
    count: items.length,
    estimateSize: (index) => ESTIMATE[items[index]?.kind ?? "row"],
    getItemKey: (index) => items[index]?.key ?? index,
    overscan: OVERSCAN_ITEMS,
    scrollMargin: container?.offsetTop ?? 0,
  });

  return (
    <div ref={setContainer} data-slot="virtual-sku-list">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtual) => {
          const item = items[virtual.index];
          if (!item) return null;
          return (
            <div
              key={virtual.key}
              ref={virtualizer.measureElement}
              data-index={virtual.index}
              className="absolute top-0 left-0 w-full"
              style={{
                transform: `translateY(${virtual.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              {item.kind === "header" ? (
                <SkuGroupHeader name={item.name} done={item.done} total={item.total} />
              ) : null}
              {item.kind === "row" ? (
                <SkuRow
                  row={item.row}
                  to={`${paths.skuCard(taskId, item.row.id)}${search}`}
                  onMarkActual={onMarkRow}
                />
              ) : null}
              {item.kind === "rest" ? (
                <RestActualButton count={item.count} onClick={() => onMarkRest(item.categoryId)} />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
