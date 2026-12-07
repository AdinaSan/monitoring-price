import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { Checkbox } from "./checkbox";
import { RadioGroup, RadioGroupItem } from "./radio-group";

const ROW = [
  "flex min-h-control-lg cursor-pointer items-center gap-3 border-b border-border py-2 last:border-b-0",
  "has-disabled:cursor-default has-disabled:text-text-tertiary",
];

interface ChoiceTextProps {
  label: ReactNode;
  meta?: ReactNode | undefined;
}

function ChoiceText({ label, meta }: ChoiceTextProps) {
  return (
    <span className="min-w-0 flex-1 text-body">
      {label}
      {meta ? <span className="block text-label text-text-secondary">{meta}</span> : null}
    </span>
  );
}

export interface ChoiceOption<V extends string = string> {
  value: V;
  label: ReactNode;
  /** Серая строка под подписью. */
  meta?: ReactNode;
  disabled?: boolean;
}

export interface ChoiceGroupProps<V extends string> extends Omit<
  ComponentProps<typeof RadioGroup>,
  "value" | "defaultValue" | "onValueChange" | "children"
> {
  options: readonly ChoiceOption<V>[];
  /** Управляемое значение; `null` — управляемо, но ничего не выбрано. */
  value?: V | null;
  defaultValue?: V;
  onValueChange?: (value: V) => void;
}

/** Пустая строка у Radix RadioGroup означает «ничего не выбрано» в управляемом режиме. */
const NO_VALUE = "";

/**
 * Строки выбора с радиокнопками и разделителями (механика промо, причина возврата).
 * Вся строка ≥52px — зона нажатия.
 */
export function ChoiceGroup<V extends string>({
  options,
  value,
  onValueChange,
  className,
  ...props
}: ChoiceGroupProps<V>) {
  const baseId = useId();
  const handleChange = (next: string) => {
    const option = options.find((item) => item.value === next);
    if (option) onValueChange?.(option.value);
  };
  return (
    <RadioGroup
      data-slot="choice-group"
      className={cn("bg-surface-1", className)}
      value={value === null ? NO_VALUE : value}
      onValueChange={handleChange}
      {...props}
    >
      {options.map((option) => {
        const id = `${baseId}-${option.value}`;
        return (
          <label key={option.value} htmlFor={id} className={cn(ROW)}>
            <RadioGroupItem id={id} value={option.value} disabled={option.disabled} />
            <ChoiceText label={option.label} meta={option.meta} />
          </label>
        );
      })}
    </RadioGroup>
  );
}

/** Контейнер для строк `ChoiceCheckbox` (SKU на фото, «Принять выбранные»). */
export function ChoiceList({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="choice-list"
      role="group"
      className={cn("flex flex-col bg-surface-1", className)}
      {...props}
    />
  );
}

export interface ChoiceCheckboxProps extends Omit<ComponentProps<typeof Checkbox>, "children"> {
  label: ReactNode;
  meta?: ReactNode;
}

/** Строка с чекбоксом: вся строка — зона нажатия. */
export function ChoiceCheckbox({ label, meta, id, className, ...props }: ChoiceCheckboxProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <label htmlFor={controlId} data-slot="choice-checkbox" className={cn(ROW, className)}>
      <Checkbox id={controlId} {...props} />
      <ChoiceText label={label} meta={meta} />
    </label>
  );
}
