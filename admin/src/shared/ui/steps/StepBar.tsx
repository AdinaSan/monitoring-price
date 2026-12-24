import { appIcons, cn, CountBadge, Icon } from "@pm/ui";
import { useEffect, useRef } from "react";

export interface StepBarItem<Step extends string> {
  key: Step;
  title: string;
  /** Шаг закончен: вместо номера — галочка (у открытого шага она не показывается). */
  done: boolean;
  /** Сколько на шаге осталось сделать; 0 или не задано — без счётчика. */
  count?: number;
}

interface StepBarProps<Step extends string> {
  /** Название ряда шагов для скринридера. */
  label: string;
  /** Подпись галочки для скринридера: «заполнено», «готово». */
  doneLabel: string;
  items: readonly StepBarItem<Step>[];
  current: Step;
  onStep: (step: Step) => void;
}

/**
 * Ряд шагов: перейти можно на любой. Шаги одной ширины; не помещаются на телефоне — ряд
 * прокручивается вбок, открытый шаг остаётся на виду.
 */
export function StepBar<Step extends string>({
  label,
  doneLabel,
  items,
  current,
  onStep,
}: StepBarProps<Step>) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <nav aria-label={label} className="overflow-x-auto rounded-field bg-surface-2">
      <ol className="grid min-w-full grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-1 p-1">
        {items.map(({ key, title, done, count = 0 }, index) => {
          const isCurrent = key === current;
          const checked = done && !isCurrent;
          return (
            <li key={key}>
              <button
                ref={isCurrent ? active : undefined}
                type="button"
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => onStep(key)}
                className={cn(
                  "flex min-h-tap w-full cursor-pointer flex-col items-center justify-center gap-x-2 rounded-tag px-2 py-1 text-body-strong sm:flex-row",
                  "focus-visible:focus-ring-inset",
                  isCurrent ? "bg-surface-1 text-ink" : "text-text-secondary hover:text-ink",
                )}
              >
                {checked ? (
                  <Icon icon={appIcons.success} className="text-status-approved-fg" />
                ) : (
                  <span className="tnum">{index + 1}</span>
                )}
                <span className="flex min-h-tag-min items-center gap-1">
                  {title}
                  {count > 0 ? <CountBadge>{count}</CountBadge> : null}
                </span>
                {checked ? <span className="sr-only"> — {doneLabel}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
