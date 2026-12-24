import { Button } from "@pm/ui";
import type { ReactNode } from "react";

interface StepFooterProps {
  backLabel: string;
  /** Нет — первый шаг, кнопки «Назад» нет. */
  onBack: (() => void) | null;
  backDisabled?: boolean;
  /** Чего не хватает, чтобы идти дальше. */
  problem?: string;
  /** Главная кнопка шага; её может не быть. */
  children?: ReactNode;
}

/** Кнопки шага внутри карточки; на телефоне остаются у нижнего края экрана. */
export function StepFooter({
  backLabel,
  onBack,
  backDisabled = false,
  problem,
  children,
}: StepFooterProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-border bg-surface-1 pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:-mb-4 max-md:rounded-b-card max-md:px-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]">
      {problem ? (
        <p role="alert" className="text-body text-brand-red">
          {problem}
        </p>
      ) : null}
      <div className="flex justify-between gap-3">
        {onBack ? (
          <Button variant="secondary" disabled={backDisabled} onClick={onBack}>
            {backLabel}
          </Button>
        ) : (
          <span />
        )}
        {children}
      </div>
    </div>
  );
}
