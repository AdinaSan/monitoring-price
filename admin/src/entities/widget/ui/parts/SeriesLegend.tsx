import type { ReactNode } from "react";
import { seriesColor } from "./chart-style";

export interface LegendItem {
  key: string;
  name: ReactNode;
  value: ReactNode;
}

/** Легенда графика: цвет серии, название и последнее значение (макет: «Сеть А · 24 500»). */
export function SeriesLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((item, index) => (
        <li key={item.key} className="flex items-center gap-2 text-body">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-pill"
            style={{ background: seriesColor(index) }}
          />
          <span className="text-text-secondary">{item.name}</span>
          <span className="text-body-strong tnum">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}
