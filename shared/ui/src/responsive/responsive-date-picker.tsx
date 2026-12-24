import { useState, type ReactNode } from "react";
import type { DateRange, Matcher } from "react-day-picker";
import { Calendar } from "../components/calendar";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "../components/popover";
import { selectTriggerClass } from "../components/surfaces";
import { useIsMobile } from "../hooks/use-is-mobile";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import type { AppLocale } from "../lib/locales";
import {
  defaultDateFormatter,
  formatRange,
  formatSingle,
  isCompleteRange,
  type DateFormatter,
} from "./date-picker-value";
import { describedByProps } from "./types";

interface DatePickerBaseProps {
  locale: AppLocale;
  /** Заголовок шторки на мобильном и подпись поля для скринридера. */
  title: string;
  placeholder: ReactNode;
  /** Недоступные дни (react-day-picker Matcher): `{ after: new Date() }`, `{ before: waveStart }`. */
  disabledDays?: Matcher | Matcher[];
  /** Какой месяц открыть, пока дата не выбрана (по умолчанию текущий): например, месяц первой доступной даты. */
  defaultMonth?: Date;
  /** Свой формат подписи в поле; по умолчанию Intl «26 окт. 2026 г.». */
  formatDate?: DateFormatter;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

export interface SingleDatePickerProps extends DatePickerBaseProps {
  mode?: "single";
  value: Date | undefined;
  onChange: (value: Date | undefined) => void;
}

export interface RangeDatePickerProps extends DatePickerBaseProps {
  mode: "range";
  value: DateRange | undefined;
  onChange: (value: DateRange | undefined) => void;
}

export type ResponsiveDatePickerProps = SingleDatePickerProps | RangeDatePickerProps;

/**
 * Выбор даты или периода: на десктопе — поповер с календарём у поля, на мобильном — шторка.
 * Окно закрывается само, когда выбран день или оба конца периода.
 */
export function ResponsiveDatePicker(props: ResponsiveDatePickerProps) {
  const { locale, title, placeholder, disabledDays, defaultMonth, id, disabled, invalid } = props;
  const format = props.formatDate ?? defaultDateFormatter;
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const text =
    props.mode === "range"
      ? formatRange(props.value, locale, format)
      : formatSingle(props.value, locale, format);

  const calendar =
    props.mode === "range" ? (
      <Calendar
        mode="range"
        locale={locale}
        selected={props.value}
        defaultMonth={props.value?.from ?? defaultMonth}
        disabled={disabledDays}
        numberOfMonths={isMobile ? 1 : 2}
        onSelect={(next) => {
          props.onChange(next);
          if (isCompleteRange(next)) setOpen(false);
        }}
      />
    ) : (
      <Calendar
        mode="single"
        locale={locale}
        selected={props.value}
        defaultMonth={props.value ?? defaultMonth}
        disabled={disabledDays}
        onSelect={(next) => {
          props.onChange(next);
          setOpen(false);
        }}
      />
    );

  const trigger = (
    <button
      type="button"
      id={id}
      disabled={disabled}
      aria-invalid={invalid ? true : undefined}
      data-placeholder={text ? undefined : ""}
      className={cn(selectTriggerClass, "tnum", props.className)}
    >
      <span>
        <span className="sr-only">{title}: </span>
        {text ?? placeholder}
      </span>
      <Icon icon={appIcons.date} className="text-text-secondary" />
    </button>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent {...describedByProps(false)}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>{calendar}</DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent aria-label={title} className="w-auto p-3">
        {calendar}
      </PopoverContent>
    </Popover>
  );
}
