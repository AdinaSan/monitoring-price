import { cn } from "../lib/cn";

export interface LangOption<V extends string = string> {
  value: V;
  /** Короткая подпись: «Ru», «Uz», «En». */
  label: string;
  /** Полное название для скринридера: «Русский», «Oʻzbekcha», «English». */
  ariaLabel?: string;
}

export interface LangSwitchProps<V extends string> {
  options: readonly LangOption<V>[];
  value: V;
  onValueChange: (value: V) => void;
  /** Подпись группы: «Язык / Til / Language». */
  "aria-label": string;
  className?: string;
}

/**
 * Текстовый переключатель языка «Ru Uz En»: активный — `ink`, жирный, подчёркнут 2px; остальные — `text-tertiary`.
 * Презентационный: язык хранит и меняет приложение (i18n).
 */
export function LangSwitch<V extends string>({
  options,
  value,
  onValueChange,
  className,
  "aria-label": ariaLabel,
}: LangSwitchProps<V>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-slot="lang-switch"
      className={cn("inline-flex gap-3", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            aria-pressed={active}
            aria-label={option.ariaLabel}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "min-h-tap min-w-6 cursor-pointer text-body focus-visible:focus-ring",
              active
                ? "font-bold text-ink underline decoration-2 underline-offset-4"
                : "text-text-tertiary hover:text-text-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
