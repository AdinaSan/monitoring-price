import { cva, type VariantProps } from "class-variance-authority";

/**
 * Кнопки дизайн-системы (README → Button):
 * - primary — чёрная pill, одна главная на экран;
 * - secondary — белая с тёмной обводкой;
 * - ghost — без фона, для иконок шапки и тулбаров;
 * - link — подчёркнутая текстовая ссылка третьего уровня;
 * - destructive — только иконка удаления `brand-red`, красная заливка запрещена.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 border border-transparent text-center",
    "text-button whitespace-normal cursor-pointer select-none transition-colors",
    "focus-visible:focus-ring",
    "disabled:cursor-default disabled:border-transparent disabled:bg-surface-2 disabled:text-text-tertiary",
    "aria-busy:cursor-progress",
  ],
  {
    variants: {
      variant: {
        primary: "bg-ink text-on-ink hover:bg-ink-hover",
        secondary: "border-border-strong bg-surface-1 text-ink hover:bg-surface-2",
        ghost: "bg-transparent text-ink hover:bg-surface-2",
        link: "min-h-tap bg-transparent px-0 text-body-strong text-ink underline underline-offset-3 disabled:bg-transparent",
        destructive: "bg-transparent text-brand-red hover:bg-surface-2",
      },
      shape: {
        pill: "rounded-pill",
        rect: "rounded-field",
      },
      size: {
        sm: "min-h-control-sm px-4 py-2 text-body-strong whitespace-nowrap",
        md: "min-h-control-md px-5 py-2",
        lg: "min-h-control-lg px-5 py-3",
        icon: "size-control-md shrink-0 p-0",
        "icon-sm": "size-icon-btn-sm shrink-0 p-0",
      },
      block: {
        true: "flex w-full",
        false: "",
      },
    },
    compoundVariants: [
      { variant: "link", className: "min-h-tap px-0 py-0" },
      { variant: "ghost", size: ["icon", "icon-sm"], className: "rounded-pill" },
      { variant: "destructive", size: ["icon", "icon-sm"], className: "rounded-pill" },
    ],
    defaultVariants: {
      variant: "primary",
      shape: "pill",
      size: "md",
      block: false,
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
