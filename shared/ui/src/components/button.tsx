import { Slot } from "radix-ui";
import type { ComponentProps, MouseEvent } from "react";
import { cn } from "../lib/cn";
import { buttonVariants, type ButtonVariantProps } from "./button-variants";
import { Spinner } from "./spinner";

export interface ButtonProps extends ComponentProps<"button">, ButtonVariantProps {
  /** Отрисовать как дочерний элемент (ссылка роутера и т. п.). */
  asChild?: boolean;
  /**
   * Спиннер поверх подписи: ширина кнопки не прыгает, вид кнопки сохраняется,
   * нажатия и отправка формы игнорируются (`aria-disabled`, `aria-busy`).
   */
  loading?: boolean;
}

function preventDefault(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

export function Button({
  className,
  variant,
  shape,
  size,
  block,
  asChild = false,
  loading = false,
  children,
  type,
  onClick,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, shape, size, block }), className);

  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={classes} onClick={onClick} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      data-slot="button"
      type={type ?? "button"}
      className={classes}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? preventDefault : onClick}
      {...props}
    >
      {loading ? (
        <>
          <span className="invisible contents">{children}</span>
          <span className="absolute inset-0 grid place-items-center">
            <Spinner />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
