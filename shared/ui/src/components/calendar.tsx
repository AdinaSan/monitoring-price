import { DayPicker, type ChevronProps, type DayPickerProps } from "react-day-picker";
import { enUS, ru, uz } from "react-day-picker/locale";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { WEEK_STARTS_ON, type AppLocale } from "../lib/locales";
import { calendarClassNames } from "./calendar-class-names";

const DAY_PICKER_LOCALE = { ru, uz, en: enUS } as const;

const CHEVRON_ICON = {
  left: appIcons.chevronLeft,
  right: appIcons.chevronRight,
  up: appIcons.chevronUp,
  down: appIcons.chevronDown,
} as const;

function CalendarChevron({ orientation = "left", className }: ChevronProps) {
  return <Icon icon={CHEVRON_ICON[orientation]} className={className} />;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type CalendarProps = DistributiveOmit<DayPickerProps, "locale"> & {
  /** Язык интерфейса: названия месяцев, дней недели и aria-подписи навигации. */
  locale: AppLocale;
};

/** Календарь (react-day-picker): дни 44px, неделя с понедельника, локали ru/uz/en. */
export function Calendar({ locale, className, classNames, components, ...props }: CalendarProps) {
  return (
    <DayPicker
      data-slot="calendar"
      locale={DAY_PICKER_LOCALE[locale]}
      weekStartsOn={WEEK_STARTS_ON}
      showOutsideDays
      className={cn("text-ink", className)}
      classNames={{ ...calendarClassNames, ...classNames }}
      components={{ Chevron: CalendarChevron, ...components }}
      {...props}
    />
  );
}
