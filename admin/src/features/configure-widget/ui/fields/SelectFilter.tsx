import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useId } from "react";

interface SelectFilterProps {
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Поле настройки виджета: подпись и выбор (Select на десктопе, шторка на телефоне). */
export function SelectFilter({ label, options, value, onChange, disabled }: SelectFilterProps) {
  const id = useId();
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
        className="w-full"
      />
    </div>
  );
}
