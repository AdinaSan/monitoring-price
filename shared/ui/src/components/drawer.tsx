import { useEffect, type ComponentProps } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { appIcons } from "../icons/app-icons";
import { cn } from "../lib/cn";
import { IconButton } from "./icon-button";

const DRAWER_CONTENT_SELECTOR = '[data-slot="drawer-content"]';
const TEXT_ENTRY_SELECTOR = "input, textarea, [contenteditable]";

/**
 * Убирает фокус с поля ввода под шторкой. vaul фокус в шторку не переносит, а кнопка на iPhone
 * фокус не забирает: клавиатура оставалась открытой и закрывала шторку (календарь «Акция до»).
 */
function dismissKeyboard(): void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active.closest(DRAWER_CONTENT_SELECTOR)) return;
  if (active.matches(TEXT_ENTRY_SELECTOR)) active.blur();
}

/**
 * Шторка снизу (vaul): ручка, свайп вниз для закрытия, фокус-ловушка, Esc; при открытии убирает
 * экранную клавиатуру. Экраны обычно используют адаптивные обёртки (`ResponsiveDialog` и др.).
 */
export function Drawer({
  shouldScaleBackground = false,
  open,
  onOpenChange,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Root>) {
  useEffect(() => {
    if (open) dismissKeyboard();
  }, [open]);
  return (
    <DrawerPrimitive.Root
      shouldScaleBackground={shouldScaleBackground}
      open={open}
      onOpenChange={(next) => {
        if (next) dismissKeyboard();
        onOpenChange?.(next);
      }}
      {...props}
    />
  );
}

export const DrawerTrigger = DrawerPrimitive.Trigger;
export const DrawerClose = DrawerPrimitive.Close;
export const DrawerPortal = DrawerPrimitive.Portal;

export function DrawerOverlay({
  className,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn("fixed inset-0 z-50 bg-scrim", className)}
      {...props}
    />
  );
}

/** Контейнер шторки: верхние углы `radius-modal`, до 90% высоты, нижний отступ с учётом safe-area. */
export function DrawerContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-sheet-max flex-col rounded-t-modal bg-surface-1 pb-safe text-ink outline-none",
          className,
        )}
        {...props}
      >
        <div
          aria-hidden
          data-slot="drawer-handle"
          className="mx-auto mt-2 h-sheet-handle-h w-sheet-handle-w shrink-0 rounded-pill bg-surface-3"
        />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

export interface DrawerHeaderProps extends ComponentProps<"div"> {
  /** Подпись крестика закрытия; без неё крестик не показывается (закрытие свайпом, scrim, Esc). */
  closeLabel?: string;
}

export function DrawerHeader({ className, closeLabel, children, ...props }: DrawerHeaderProps) {
  return (
    <div
      data-slot="drawer-header"
      className={cn("flex items-start gap-2 px-4 pt-3 pb-3", className)}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-2">{children}</div>
      {closeLabel ? (
        <DrawerPrimitive.Close asChild>
          <IconButton icon={appIcons.close} label={closeLabel} className="-mr-2" />
        </DrawerPrimitive.Close>
      ) : null}
    </div>
  );
}

export function DrawerTitle({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("text-app-title", className)}
      {...props}
    />
  );
}

export function DrawerDescription({
  className,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-item text-text-secondary", className)}
      {...props}
    />
  );
}

/** Прокручиваемое тело шторки. */
export function DrawerBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-body"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4",
        className,
      )}
      {...props}
    />
  );
}

/** Низ шторки: кнопки на всю ширину столбиком, главная сверху. */
export function DrawerFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn(
        "flex flex-col gap-2 px-4 pt-4 [&>[data-slot=button]]:min-h-control-lg",
        className,
      )}
      {...props}
    />
  );
}
