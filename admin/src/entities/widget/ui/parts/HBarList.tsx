import { cn } from "@pm/ui";
import type { ReactNode } from "react";
import { BAR_TONE, DEFAULT_BAR_TONE, type BarTone } from "./chart-style";

const PERCENT = 100;

export interface HBarItem {
  key: string;
  label: ReactNode;
  /** Полное название: подсказка, когда подпись обрезана. */
  title: string;
  /** Вторая строка под подписью (сеть, регион, «маркетов: 3»). */
  meta?: string;
  value: ReactNode;
  /** Длина полосы, 0…1 от максимума. */
  ratio: number;
  tone?: BarTone;
}

/**
 * Горизонтальные полосы «подпись — полоса — значение» (макет Widgets: цены по сетям, топ, рейтинги).
 * Колонки общие на весь список, поэтому полосы начинаются и кончаются на одной линии и их длины можно
 * сравнивать. В узком контейнере подпись встаёт над полосой.
 */
export function HBarList({ items, label }: { items: readonly HBarItem[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-3 @md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]"
    >
      {items.map((item) => (
        <li key={item.key} className="col-span-full grid grid-cols-subgrid items-center gap-y-1">
          <span className="flex min-w-0 flex-col">
            <span
              title={item.title}
              className="text-body break-words md:line-clamp-2 md:[&_a]:inline"
            >
              {item.label}
            </span>
            {item.meta ? (
              <span title={item.meta} className="line-clamp-2 text-label text-text-secondary">
                {item.meta}
              </span>
            ) : null}
          </span>
          <span className="col-span-2 row-start-2 h-2 rounded-tag bg-surface-2 @md:col-span-1 @md:row-start-auto">
            <span
              className={cn("block h-2 rounded-tag", BAR_TONE[item.tone ?? DEFAULT_BAR_TONE])}
              style={{ width: `${String(Math.max(0, Math.min(1, item.ratio)) * PERCENT)}%` }}
            />
          </span>
          <span className="col-start-2 row-start-1 text-right text-body-strong whitespace-nowrap tnum @md:col-start-auto @md:row-start-auto">
            {item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
