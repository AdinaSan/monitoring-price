import { useState, type ReactNode } from "react";
import { Button } from "../components/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "../components/popover";
import { useControllableState } from "../hooks/use-controllable-state";
import { useIsMobile } from "../hooks/use-is-mobile";
import { MultiSelectToolbar } from "./multi-select-toolbar";
import { MultiSelectTrigger } from "./multi-select-trigger";
import { SelectCommand } from "./select-command";
import { useSelectLabels } from "./select-labels";
import type { SelectOption } from "./select-option";
import {
  popoverContentClass,
  popoverListClass,
  sheetCommandClass,
  sheetContentClass,
} from "./select-sheet";
import { describedByProps } from "./types";

/** Чипов в поле по умолчанию (десктоп / телефон); остальные выбранные — «+N». */
const DEFAULT_MAX_CHIPS = 2;
const DEFAULT_MAX_CHIPS_MOBILE = 1;
const NO_VALUES: readonly never[] = [];

export interface ResponsiveMultiSelectProps<V extends string> {
  options: readonly SelectOption<V>[];
  value?: readonly V[];
  defaultValue?: readonly V[];
  onValueChange?: (value: V[]) => void;
  /** Текст, пока ничего не выбрано. */
  placeholder: ReactNode;
  /** Заголовок шторки на мобильном и подпись поля для скринридера. */
  title: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  /** Сколько выбранных показывать чипами в поле до «+N». По умолчанию 2, на телефоне 1. */
  maxChips?: number;
  /** «Выбрать все / Снять все» (по найденным) над списком. По умолчанию — да. */
  bulkActions?: boolean;
}

/**
 * Мультивыбор с поиском (регионы сотрудника, маркеты, сети).
 * Поле — чипы выбранных с крестиком и «+N». Десктоп — поповер: поиск, «Выбрать все / Снять все», список
 * с галочками; выбор применяется сразу, Esc или клик мимо закрывают. Телефон — шторка на 90% высоты:
 * поиск закреплён сверху, строки 52px, внизу «Готово».
 */
export function ResponsiveMultiSelect<V extends string>({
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
  maxChips,
  bulkActions = true,
}: ResponsiveMultiSelectProps<V>) {
  const isMobile = useIsMobile();
  const labels = useSelectLabels();
  const [current = NO_VALUES, setCurrent] = useControllableState<readonly V[] | undefined>({
    value,
    defaultValue,
    onChange: (next) => onValueChange?.([...(next ?? NO_VALUES)]),
  });
  const [open, setOpenState] = useState(false);
  const [search, setSearch] = useState("");
  const selectedSet = new Set<V>(current);
  const selected = current.flatMap((item) => options.filter((option) => option.value === item));

  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) setSearch("");
  };
  const toggle = (item: V) =>
    setCurrent(selectedSet.has(item) ? current.filter((v) => v !== item) : [...current, item]);
  const remove = (item: V) => setCurrent(current.filter((v) => v !== item));

  const command = (
    <SelectCommand
      multiple
      options={options}
      title={title}
      search={search}
      onSearchChange={setSearch}
      isSelected={(item) => selectedSet.has(item)}
      onSelect={toggle}
      size={isMobile ? "lg" : "md"}
      className={isMobile ? sheetCommandClass : undefined}
      listClassName={isMobile ? undefined : popoverListClass(options.length)}
      toolbar={
        bulkActions ? (
          <MultiSelectToolbar
            options={options}
            value={current}
            search={search}
            onValueChange={setCurrent}
          />
        ) : null
      }
    />
  );

  const trigger = (
    <MultiSelectTrigger
      id={id}
      selected={selected}
      maxChips={maxChips ?? (isMobile ? DEFAULT_MAX_CHIPS_MOBILE : DEFAULT_MAX_CHIPS)}
      title={title}
      placeholder={placeholder}
      open={open}
      disabled={disabled}
      invalid={invalid}
      onRemove={remove}
      fieldClassName={className}
      role={isMobile ? undefined : "combobox"}
      aria-haspopup={isMobile ? "dialog" : "listbox"}
      aria-expanded={open}
    />
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent {...describedByProps(!bulkActions)} className={sheetContentClass}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {bulkActions ? null : (
              <DrawerDescription>{labels.selectedCount(current.length)}</DrawerDescription>
            )}
          </DrawerHeader>
          {command}
          <DrawerFooter className="border-t border-border pb-4">
            <Button block onClick={() => setOpen(false)}>
              {labels.done}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        </div>
      </PopoverAnchor>
      <PopoverContent aria-label={title} className={popoverContentClass}>
        {command}
      </PopoverContent>
    </Popover>
  );
}
