import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useId } from "react";

interface SelectFilterProps {
  label: string;
  /** Короткое пояснение под полем, если по названию не понятно. */
  hint?: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Поиск в списке; по умолчанию — сам, если пунктов больше порога кита. */
  searchable?: boolean;
}

/** Поле настройки виджета: подпись и выбор (Select на десктопе, шторка на телефоне). */
export function SelectFilter({
  label,
  hint,
  options,
  value,
  onChange,
  disabled,
  searchable,
}: SelectFilterProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-text-secondary">
        {label}
      </label>
      <ResponsiveSelect
        id={id}
        title={label}
        placeholder={label}
        options={options}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        searchable={searchable}
        className="w-full"
        aria-describedby={hintId}
      />
      {hint ? (
        <span id={hintId} className="text-label text-text-secondary">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
