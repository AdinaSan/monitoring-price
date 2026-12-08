import { useId, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "../components/popover";
import { selectTriggerClass } from "../components/surfaces";
import { useControllableState } from "../hooks/use-controllable-state";
import { useIsMobile } from "../hooks/use-is-mobile";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { SelectCommand } from "./select-command";
import type { ResponsiveSelectProps } from "./select-option";
import {
  popoverContentClass,
  popoverListClass,
  sheetCommandClass,
  sheetContentClass,
} from "./select-sheet";
import { describedByProps } from "./types";

/**
 * Выбор одного значения с поиском (вызывается из `ResponsiveSelect`, когда `searchable`).
 * Десктоп — поповер у поля: поиск в фокусе, стрелки, Enter выбирает и закрывает.
 * Телефон — шторка на 90% высоты: поиск закреплён сверху, строки 52px, выбор закрывает шторку.
 */
export function SearchableSelect<V extends string>({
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
}: Omit<ResponsiveSelectProps<V>, "searchable">) {
  const isMobile = useIsMobile();
  const [current, setCurrent] = useControllableState<V | undefined>({
    value,
    defaultValue,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const [open, setOpenState] = useState(false);
  const [search, setSearch] = useState("");
  const labelId = useId();
  const valueId = useId();
  const selected = options.find((option) => option.value === current);
  const text = selected ? selected.label : placeholder;

  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) setSearch("");
  };

  const command = (
    <SelectCommand
      options={options}
      title={title}
      search={search}
      onSearchChange={setSearch}
      initialValue={current}
      isSelected={(item) => item === current}
      onSelect={(item) => {
        setCurrent(item);
        setOpen(false);
      }}
      size={isMobile ? "lg" : "md"}
      className={isMobile ? sheetCommandClass : undefined}
      listClassName={isMobile ? undefined : popoverListClass(options.length)}
    />
  );

  const trigger = (
    <button
      type="button"
      id={id}
      disabled={disabled}
      // Имя — подпись поля и видимое значение («Регион г. Ташкент»), как у `ResponsiveSelect` без поиска:
      // у combobox имя не берётся из содержимого, поэтому на десктопе — `aria-labelledby`.
      role={isMobile ? undefined : "combobox"}
      aria-haspopup={isMobile ? "dialog" : "listbox"}
      aria-expanded={open}
      aria-labelledby={isMobile ? undefined : `${labelId} ${valueId}`}
      aria-invalid={invalid ? true : undefined}
      data-placeholder={selected ? undefined : ""}
      className={cn(selectTriggerClass, className)}
    >
      {isMobile ? (
        <span>
          <span className="sr-only">{title}: </span>
          {text}
        </span>
      ) : (
        <>
          <span id={labelId} className="sr-only">
            {title}
          </span>
          <span id={valueId}>{text}</span>
        </>
      )}
      <Icon icon={appIcons.chevronDown} className="shrink-0 text-text-secondary" />
    </button>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent {...describedByProps(false)} className={sheetContentClass}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          {command}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent aria-label={title} className={popoverContentClass}>
        {command}
      </PopoverContent>
    </Popover>
  );
}
