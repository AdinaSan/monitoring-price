import { useId, useMemo, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { FieldContext, type FieldContextValue } from "./field-context";

export interface FieldProps {
  /** Подпись внутри поля сверху («Логин», «Цена на полке»). */
  label: ReactNode;
  /** Подсказка под полем, `text-secondary`. */
  hint?: ReactNode;
  /** Текст ошибки: красная обводка и текст `brand-red`. Заменяет подсказку. */
  error?: ReactNode;
  /** Единица справа от значения серым («сум», «кг»). */
  suffix?: ReactNode;
  /** Явный id контрола; по умолчанию генерируется. */
  id?: string;
  disabled?: boolean;
  className?: string;
  /** Один контрол: `Input` или `Textarea` — получат id, aria-describedby, aria-invalid. */
  children: ReactNode;
}

/**
 * TextField дизайн-системы: залитый `surface-2` контейнер с подписью внутри,
 * в фокусе — белый фон и обводка `ink`, при ошибке — обводка `brand-red`.
 */
export function Field({
  label,
  hint,
  error,
  suffix,
  id,
  disabled,
  className,
  children,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  const invalid = error !== undefined && error !== null && error !== false;
  const message = invalid ? error : hint;

  const context = useMemo<FieldContextValue>(
    () => ({
      controlId,
      describedBy: message ? messageId : undefined,
      invalid,
      disabled: disabled === true,
    }),
    [controlId, message, messageId, invalid, disabled],
  );

  return (
    <div
      data-slot="field"
      data-disabled={disabled ? true : undefined}
      className={cn("flex flex-col gap-1", className)}
    >
      <label
        htmlFor={controlId}
        data-invalid={invalid || undefined}
        className={cn(
          "flex min-h-field cursor-text flex-col justify-center rounded-field border border-transparent bg-surface-2 px-4 py-2",
          "hover:bg-surface-3 focus-within:border-ink focus-within:bg-surface-1 focus-within:hover:bg-surface-1",
          "data-invalid:border-brand-red data-invalid:bg-surface-1",
          disabled && "pointer-events-none text-text-tertiary",
        )}
      >
        <span className="text-label text-text-secondary">{label}</span>
        <span className="flex items-baseline gap-2">
          <FieldContext value={context}>{children}</FieldContext>
          {suffix ? <span className="shrink-0 text-item text-text-secondary">{suffix}</span> : null}
        </span>
      </label>
      {message ? (
        <p
          id={messageId}
          className={cn("text-label", invalid ? "text-brand-red" : "text-text-secondary")}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
