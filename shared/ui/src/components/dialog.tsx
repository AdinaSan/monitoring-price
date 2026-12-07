import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { appIcons } from "../icons/app-icons";
import { cn } from "../lib/cn";
import { IconButton } from "./icon-button";
import { scrimClass } from "./surfaces";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export function DialogOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(scrimClass, className)}
      {...props}
    />
  );
}

const SIZE_CLASS = {
  md: "max-w-modal",
  lg: "max-w-modal-lg",
} as const;

export interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  /** md — 480px (по умолчанию), lg — 640px для форм справочников. */
  size?: keyof typeof SIZE_CLASS;
}

/**
 * Модальное окно на десктопе: белое, `radius-modal`, без тени, на `scrim`.
 * На мобильном используйте `ResponsiveDialog` — он откроет шторку.
 */
export function DialogContent({ className, size = "md", children, ...props }: DialogContentProps) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 flex max-h-sheet-max w-[calc(100%-var(--space-8))] -translate-x-1/2 -translate-y-1/2 flex-col",
          "rounded-modal bg-surface-1 text-ink outline-none",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          SIZE_CLASS[size],
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

export interface DialogHeaderProps extends ComponentProps<"div"> {
  /** Подпись крестика закрытия; без неё крестик не показывается. */
  closeLabel?: string;
}

export function DialogHeader({ className, closeLabel, children, ...props }: DialogHeaderProps) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex items-start gap-4 px-6 pt-6 pb-4", className)}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
      {closeLabel ? (
        <DialogPrimitive.Close asChild>
          <IconButton icon={appIcons.close} label={closeLabel} className="-mt-2 -mr-3" />
        </DialogPrimitive.Close>
      ) : null}
    </div>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-section-title", className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-item text-text-secondary", className)}
      {...props}
    />
  );
}

/** Прокручиваемое тело окна. */
export function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-6", className)}
      {...props}
    />
  );
}

/** Низ окна: главная кнопка справа, второстепенная слева. */
export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-wrap items-center justify-end gap-2 px-6 pb-6", className)}
      {...props}
    />
  );
}
