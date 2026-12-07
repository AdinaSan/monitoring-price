import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/** Белая карточка с обводкой и горизонтальной прокруткой — контейнер таблицы (`kz-tablecard`). */
export function TableCard({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="table-card"
      className={cn(
        "relative overflow-x-auto rounded-card border border-border bg-surface-1",
        className,
      )}
      {...props}
    />
  );
}

export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <table
      data-slot="table"
      className={cn("w-full border-collapse text-body", className)}
      {...props}
    />
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={className} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&>tr:last-child>td]:border-b-0", className)}
      {...props}
    />
  );
}

export function TableFooter({ className, ...props }: ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t border-border font-bold", className)}
      {...props}
    />
  );
}

export interface TableRowProps extends ComponentProps<"tr"> {
  /** Выбранная строка — фон `surface-2`. */
  selected?: boolean;
  /** Неактивная строка — весь текст `text-tertiary`. */
  inactive?: boolean;
}

export function TableRow({
  selected = false,
  inactive = false,
  className,
  ...props
}: TableRowProps) {
  return (
    <tr
      data-slot="table-row"
      data-selected={selected || undefined}
      data-inactive={inactive || undefined}
      aria-selected={selected || undefined}
      className={cn(
        "group/tr [tbody>&]:hover:bg-surface-2 data-selected:bg-surface-2",
        // Неактивная строка — серым `text-secondary`: `text-tertiary` не проходит контраст AA, а текст строки нужно читать.
        "data-inactive:text-text-secondary data-inactive:[&_*]:text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}

interface CellAlignProps {
  /** Числовая колонка: вправо, табличные цифры, без переноса. */
  numeric?: boolean;
}

/** Заголовок колонки: жирный мелкий, чёрная линия снизу, переносится на 2 строки вместо обрезки. */
export function TableHead({
  numeric = false,
  className,
  ...props
}: ComponentProps<"th"> & CellAlignProps) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        "border-b border-border-strong px-4 py-3 text-left align-bottom text-th text-ink",
        numeric && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  numeric = false,
  className,
  ...props
}: ComponentProps<"td"> & CellAlignProps) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "border-b border-border px-4 py-3 align-middle",
        numeric && "text-right whitespace-nowrap tnum",
        className,
      )}
      {...props}
    />
  );
}

export function TableCaption({ className, ...props }: ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("px-4 py-3 text-label text-text-secondary", className)}
      {...props}
    />
  );
}
