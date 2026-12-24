import { cn } from "@pm/ui";
import type { ReactNode } from "react";
import { BAR_TONE, DEFAULT_BAR_TONE, type BarTone } from "./chart-style";

const PERCENT = 100;

export interface HBarItem {
  key: string;
  label: ReactNode;
  /** Вторая строка под подписью (сеть, регион, «маркетов: 3»). */
  meta?: ReactNode;
  value: ReactNode;
  /** Длина полосы, 0…1 от максимума. */
  ratio: number;
  tone?: BarTone;
}

/**
 * Горизонтальные полосы «подпись — полоса — значение» (макет Widgets: цены по сетям, топ, рейтинги).
 * В узком контейнере подпись встаёт над полосой.
 */
export function HBarList({ items, label }: { items: readonly HBarItem[]; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {items.map((item) => (
        <li
          key={item.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @md:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]"
        >
          <span className="flex min-w-0 flex-col">
            <span className="break-words text-body">{item.label}</span>
            {item.meta ? (
              <span className="truncate text-label text-text-secondary">{item.meta}</span>
            ) : null}
          </span>
          <span className="col-span-2 row-start-2 h-2 rounded-tag bg-surface-2 @md:col-span-1 @md:row-start-auto">
            <span
              className={cn("block h-2 rounded-tag", BAR_TONE[item.tone ?? DEFAULT_BAR_TONE])}
              style={{ width: `${String(Math.max(0, Math.min(1, item.ratio)) * PERCENT)}%` }}
            />
          </span>
          <span className="col-start-2 row-start-1 text-right text-body-strong tnum @md:col-start-auto @md:row-start-auto">
            {item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
