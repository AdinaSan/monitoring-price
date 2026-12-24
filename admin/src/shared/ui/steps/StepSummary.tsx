import { appIcons, Card, CardTitle, Icon } from "@pm/ui";
import type { ReactNode } from "react";

export interface StepSummaryItem<Step extends string> {
  key: Step;
  title: string;
  /** Что сделано на шаге, одной строкой. */
  text: string;
  done: boolean;
  /** Чего не хватает — красной строкой. */
  problem?: string;
}

interface StepSummaryProps<Step extends string> {
  title: string;
  items: readonly StepSummaryItem<Step>[];
  onStep: (step: Step) => void;
  /** Строка под списком. */
  children?: ReactNode;
}

/** «Итог» рядом с шагами: каждый шаг одной строкой; нажатие открывает шаг. */
export function StepSummary<Step extends string>({
  title,
  items,
  onStep,
  children,
}: StepSummaryProps<Step>) {
  return (
    <Card aria-label={title} className="gap-3 md:p-5">
      <CardTitle>{title}</CardTitle>
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => onStep(item.key)}
              className="flex min-h-tap w-full cursor-pointer items-start gap-3 rounded-tag py-3 text-left focus-visible:focus-ring"
            >
              {item.done ? (
                <Icon icon={appIcons.success} className="text-status-approved-fg" />
              ) : (
                <span
                  aria-hidden
                  className="size-icon shrink-0 rounded-full border-2 border-current text-text-secondary"
                />
              )}
              <span className="flex min-w-0 flex-1 flex-col break-words">
                <span className="text-body-strong">{item.title}</span>
                <span className="text-body text-text-secondary">{item.text}</span>
                {item.problem ? (
                  <span className="text-label text-brand-red">{item.problem}</span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {children}
    </Card>
  );
}
