import { cn } from "../lib/cn";

export interface LangOption<V extends string = string> {
  value: V;
  /** Короткая подпись: «Ru», «Uz», «En». */
  label: string;
  /** Полное название для скринридера: «Русский», «Özbekça», «English». */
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
 * Текстовый переключатель языка «Ru Uz En»: активный — `ink`, жирный, подчёркнут 2px; остальные — `text-secondary`
 * (`text-tertiary` из макета не проходит контраст WCAG AA 4.5:1). Доступное имя — видимая подпись и полное
 * название («Uz Özbekça»): видимый текст входит в имя (WCAG 2.5.3 «Label in Name»).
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
            onClick={() => onValueChange(option.value)}
            className={cn(
              "min-h-tap min-w-6 cursor-pointer text-body focus-visible:focus-ring",
              active
                ? "font-bold text-ink underline decoration-2 underline-offset-4"
                : "text-text-secondary hover:text-ink",
            )}
          >
            {option.label}
            {option.ariaLabel ? <span className="sr-only"> {option.ariaLabel}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
