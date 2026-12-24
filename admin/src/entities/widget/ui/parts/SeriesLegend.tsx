import type { ReactNode } from "react";

export interface LegendItem {
  key: string;
  name: ReactNode;
  color: string;
  value: ReactNode;
}

/** Легенда графика: цвет серии, название и последнее значение (макет: «Сеть А · 24 500»). */
export function SeriesLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-2 text-body">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-pill"
            style={{ background: item.color }}
          />
          <span className="min-w-0 text-text-secondary">{item.name}</span>
          <span className="shrink-0 text-body-strong tnum">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}
