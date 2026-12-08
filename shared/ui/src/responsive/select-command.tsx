import type { ReactNode } from "react";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "../components/command";
import { appIcons } from "../icons/app-icons";
import { ICON_STROKE_WIDTH_STRONG, Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { useSelectLabels } from "./select-labels";
import { filterSelectOption, optionSearchTexts, type SelectOption } from "./select-option";

export interface SelectCommandProps<V extends string> {
  options: readonly SelectOption<V>[];
  isSelected: (value: V) => boolean;
  onSelect: (value: V) => void;
  /** Мультивыбор: квадрат-галочка слева; одиночный — галочка справа у выбранного. */
  multiple?: boolean;
  /** Подпись поля поиска и списка для скринридера. */
  title: string;
  search: string;
  onSearchChange: (search: string) => void;
  /** `lg` — строки 52px для шторки на телефоне. */
  size?: "md" | "lg";
  /** Пункт, подсвеченный при открытии (выбранное значение). */
  initialValue?: V | undefined;
  /** Строка между поиском и списком («Выбрано: 3 · Выбрать все»). */
  toolbar?: ReactNode;
  className?: string;
  listClassName?: string;
}

/** Квадрат как у `Checkbox`, но не интерактивный: пункт списка сам переключает выбор. */
function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "grid size-choice-mark shrink-0 place-items-center rounded-tag border-2 border-ink bg-surface-1 text-on-ink",
        "data-[state=checked]:bg-ink",
      )}
    >
      {checked ? (
        <Icon icon={appIcons.check} size="sm" strokeWidth={ICON_STROKE_WIDTH_STRONG} />
      ) : null}
    </span>
  );
}

/**
 * Поле поиска + список (cmdk): стрелки, Home/End, Enter, поиск без регистра по всем языкам пункта.
 * Поле поиска не прокручивается вместе со списком.
 */
export function SelectCommand<V extends string>({
  options,
  isSelected,
  onSelect,
  multiple = false,
  title,
  search,
  onSearchChange,
  size = "md",
  initialValue,
  toolbar,
  className,
  listClassName,
}: SelectCommandProps<V>) {
  const labels = useSelectLabels();
  return (
    <Command
      label={title}
      filter={filterSelectOption}
      defaultValue={initialValue}
      loop
      className={cn("gap-2", className)}
    >
      <CommandInput
        value={search}
        onValueChange={onSearchChange}
        placeholder={labels.search}
        className={size === "lg" ? "min-h-control-lg" : undefined}
      />
      {toolbar}
      <CommandList label={title} className={listClassName}>
        <CommandEmpty>
          <Icon icon={appIcons.searchEmpty} className="text-text-tertiary" />
          {labels.empty}
        </CommandEmpty>
        {options.map((option) => {
          const checked = isSelected(option.value);
          return (
            <CommandItem
              key={option.value}
              value={option.value}
              keywords={optionSearchTexts(option)}
              disabled={option.disabled}
              aria-checked={checked}
              data-checked={checked || undefined}
              onSelect={() => onSelect(option.value)}
              className={cn(
                size === "lg" && "min-h-control-lg",
                !multiple && "data-checked:font-bold",
              )}
            >
              {multiple ? <CheckMark checked={checked} /> : null}
              <span className="min-w-0 flex-1">
                {option.label}
                {option.meta ? (
                  <span className="block text-label font-normal text-text-secondary">
                    {option.meta}
                  </span>
                ) : null}
              </span>
              {!multiple && checked ? <Icon icon={appIcons.check} className="shrink-0" /> : null}
            </CommandItem>
          );
        })}
      </CommandList>
    </Command>
  );
}
