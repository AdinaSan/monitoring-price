import { useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../components/alert-dialog";
import { Button } from "../components/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import { useControllableState } from "../hooks/use-controllable-state";
import { useIsMobile } from "../hooks/use-is-mobile";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { describedByProps, type OverlayOpenProps } from "./types";

export interface ConfirmSheetProps extends OverlayOpenProps {
  title: ReactNode;
  description?: ReactNode;
  /** Дополнительное содержимое между текстом и кнопками (сводка «Собрано 38 из 100»). */
  children?: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  /**
   * Действие. Если вернёт Promise — кнопка покажет загрузку, окно закроется после успеха
   * и останется открытым при ошибке (ошибку показывает экран).
   */
  onConfirm: () => void | Promise<void>;
  /** Подтверждать пока нельзя (например, нет связи) — причину показывает `children`. */
  confirmDisabled?: boolean;
  /**
   * destructive — необратимое действие (удаление, освобождение маркета): иконка `brand-red` у заголовка.
   * Кнопка остаётся чёрной: красная заливка кнопок в дизайн-системе запрещена.
   */
  variant?: "default" | "destructive";
}

/**
 * Подтверждение: на десктопе — AlertDialog (role="alertdialog", без крестика, Esc = отмена),
 * на мобильном — шторка с кнопками на всю ширину (главная сверху).
 */
export function ConfirmSheet({
  open,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  confirmDisabled = false,
  variant = "default",
}: ConfirmSheetProps) {
  const isMobile = useIsMobile();
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [pending, setPending] = useState(false);

  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // Ошибку показывает экран (onConfirm сам решает, как): окно остаётся открытым для повтора.
    } finally {
      setPending(false);
    }
  };

  const heading = (
    <span className="flex items-start gap-2">
      {variant === "destructive" ? (
        <Icon icon={appIcons.delete} tone="danger" className="mt-1" />
      ) : null}
      <span className="min-w-0 flex-1">{title}</span>
    </span>
  );

  const confirmButton = (
    <Button
      variant="primary"
      loading={pending}
      disabled={confirmDisabled}
      onClick={() => void confirm()}
    >
      {confirmLabel}
    </Button>
  );

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={setOpen} dismissible={!pending}>
        {trigger ? <DrawerTrigger asChild>{trigger}</DrawerTrigger> : null}
        <DrawerContent role="alertdialog" {...describedByProps(Boolean(description))}>
          <DrawerHeader>
            <DrawerTitle>{heading}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          {children ? <DrawerBody>{children}</DrawerBody> : null}
          <DrawerFooter>
            {confirmButton}
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              {cancelLabel}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => (pending ? undefined : setOpen(next))}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent {...describedByProps(Boolean(description))}>
        <AlertDialogTitle>{heading}</AlertDialogTitle>
        {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        {children}
        <div className="mt-2 flex flex-row-reverse flex-wrap justify-start gap-2">
          {confirmButton}
          <AlertDialogCancel asChild>
            <Button variant="secondary" disabled={pending}>
              {cancelLabel}
            </Button>
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
