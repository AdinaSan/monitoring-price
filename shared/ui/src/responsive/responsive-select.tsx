import { useId, useState, type ReactNode } from "react";
import { ChoiceGroup, type ChoiceOption } from "../components/choice";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/select";
import { selectTriggerClass } from "../components/surfaces";
import { useControllableState } from "../hooks/use-controllable-state";
import { useIsMobile } from "../hooks/use-is-mobile";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { describedByProps } from "./types";

export type SelectOption<V extends string = string> = ChoiceOption<V>;

export interface ResponsiveSelectProps<V extends string> {
  options: readonly SelectOption<V>[];
  value?: V;
  defaultValue?: V;
  onValueChange?: (value: V) => void;
  /** Текст, пока ничего не выбрано. */
  placeholder: ReactNode;
  /** Заголовок шторки на мобильном и подпись поля для скринридера. */
  title: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * Выбор из списка: на десктопе — Select (Radix), на мобильном — поле-кнопка и шторка
 * со строками-радио ≥52px; выбор закрывает шторку.
 */
export function ResponsiveSelect<V extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  title,
  id,
  disabled,
  invalid,
  className,
}: ResponsiveSelectProps<V>) {
  const isMobile = useIsMobile();
  const [current, setCurrent] = useControllableState<V | undefined>({
    value,
    defaultValue,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const [open, setOpen] = useState(false);
  const labelId = useId();
  const valueId = useId();

  if (isMobile) {
    const selected = options.find((option) => option.value === current);
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-invalid={invalid ? true : undefined}
            data-placeholder={selected ? undefined : ""}
            className={cn(selectTriggerClass, className)}
          >
            <span>
              <span className="sr-only">{title}: </span>
              {selected ? selected.label : placeholder}
            </span>
            <Icon icon={appIcons.chevronDown} className="text-text-secondary" />
          </button>
        </DrawerTrigger>
        <DrawerContent {...describedByProps(false)}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <ChoiceGroup
              aria-label={title}
              options={options}
              value={current ?? null}
              onValueChange={(next) => {
                setCurrent(next);
                setOpen(false);
              }}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  }

  const handleChange = (next: string) => {
    const option = options.find((item) => item.value === next);
    if (option) setCurrent(option.value);
  };

  return (
    <Select value={current ?? ""} onValueChange={handleChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        // Имя — подпись поля и видимое значение («Регион Все регионы»): у combobox имя не берётся
        // из содержимого, а `aria-label` без значения нарушает WCAG 2.5.3 «Label in Name».
        aria-labelledby={`${labelId} ${valueId}`}
        aria-invalid={invalid ? true : undefined}
        className={className}
      >
        <span id={labelId} className="sr-only">
          {title}
        </span>
        <SelectValue id={valueId} placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
