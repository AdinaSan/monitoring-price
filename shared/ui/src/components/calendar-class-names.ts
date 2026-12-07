import type { ClassNames } from "react-day-picker";

const DAY_BUTTON = [
  "mx-auto grid size-control-md cursor-pointer place-items-center rounded-pill text-body text-ink tnum",
  "hover:bg-surface-2 focus-visible:focus-ring disabled:cursor-default disabled:hover:bg-transparent",
].join(" ");

const NAV_BUTTON = [
  "grid size-control-md cursor-pointer place-items-center rounded-pill text-ink",
  "hover:bg-surface-2 focus-visible:focus-ring disabled:cursor-default disabled:text-text-tertiary disabled:hover:bg-transparent",
].join(" ");

/** Классы react-day-picker на токенах: выбранный день — чёрный круг, диапазон — `surface-2`. */
export const calendarClassNames: Partial<ClassNames> = {
  root: "relative w-full",
  months: "relative flex flex-col gap-6 md:flex-row",
  month: "flex w-full flex-col gap-2",
  nav: "absolute inset-x-0 top-0 z-10 flex items-center justify-between",
  button_previous: NAV_BUTTON,
  button_next: NAV_BUTTON,
  month_caption: "flex h-control-md items-center justify-center",
  caption_label: "text-body-strong first-letter:uppercase",
  dropdowns: "flex items-center gap-2",
  month_grid: "w-full border-collapse",
  weekdays: "flex",
  weekday: "flex-1 py-1 text-center text-label text-text-secondary",
  weeks: "flex flex-col gap-0.5",
  week: "flex w-full",
  day: "flex-1 p-0 text-center",
  day_button: DAY_BUTTON,
  selected: "[&>button]:bg-ink [&>button]:text-on-ink [&>button]:hover:bg-ink-hover",
  today: "[&>button]:font-bold [&>button]:underline [&>button]:underline-offset-4",
  outside: "[&>button]:text-text-tertiary",
  disabled: "[&>button]:text-text-tertiary",
  range_start: "rounded-l-pill bg-surface-2",
  range_end: "rounded-r-pill bg-surface-2",
  range_middle:
    "bg-surface-2 [&>button]:bg-transparent [&>button]:text-ink [&>button]:hover:bg-surface-3",
  hidden: "invisible",
};
