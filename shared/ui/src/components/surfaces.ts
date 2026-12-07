/**
 * Общие классы поверхностей. Дизайн плоский — всплывающие слои отделяются обводкой `border`, без теней.
 */

/** Всплывающие слои на десктопе: меню, поповер, список Select. */
export const floatingSurface = [
  "z-50 rounded-card border border-border bg-surface-1 text-ink",
  "data-[state=open]:animate-in data-[state=closed]:animate-out",
  "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
  "data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2",
].join(" ");

/** Затемнение под модальным окном и шторкой. */
export const scrimClass = [
  "fixed inset-0 z-50 bg-scrim",
  "data-[state=open]:animate-in data-[state=open]:fade-in-0",
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
].join(" ");

/** Кнопка-поле для Select, ResponsiveSelect и ResponsiveDatePicker. */
export const selectTriggerClass = [
  "flex min-h-control-md w-full cursor-pointer items-center justify-between gap-2 rounded-field border border-transparent bg-surface-2 px-3 py-2",
  "text-left text-item text-ink hover:bg-surface-3",
  "focus-visible:focus-ring data-[state=open]:border-ink data-[state=open]:bg-surface-1",
  "aria-invalid:border-brand-red aria-invalid:bg-surface-1",
  "data-placeholder:text-text-secondary disabled:cursor-default disabled:text-text-tertiary disabled:hover:bg-surface-2",
  "[&>span]:min-w-0 [&>span]:truncate",
].join(" ");
