import type { ReactNode } from "react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/dialog";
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
import { describedByProps, type OverlayOpenProps } from "./types";

export interface ResponsiveDialogProps extends OverlayOpenProps {
  title: ReactNode;
  description?: ReactNode;
  /** Подпись крестика закрытия (i18n), обязательна. */
  closeLabel: string;
  /** Содержимое (форма, список, текст). Прокручивается, если не помещается. */
  children?: ReactNode;
  /**
   * Кнопки. На десктопе — в ряд справа, на мобильном — столбиком на всю ширину.
   * Порядок в разметке: главная первой; на десктопе ряд разворачивается, и главная оказывается справа.
   */
  footer?: ReactNode;
  /** Ширина окна на десктопе: md 480px (по умолчанию), lg 640px. */
  size?: "md" | "lg";
  /** false — нельзя закрыть свайпом, кликом по фону и Esc (несохраняемая форма). */
  dismissible?: boolean;
}

/**
 * Модальное окно: на десктопе — Dialog по центру, на мобильном — шторка снизу (vaul):
 * ручка, свайп вниз, safe-area, фокус-ловушка, Esc. Экран не знает, где он открыт.
 */
export function ResponsiveDialog({
  open,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  description,
  closeLabel,
  children,
  footer,
  size = "md",
  dismissible = true,
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile();
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={setOpen} dismissible={dismissible}>
        {trigger ? <DrawerTrigger asChild>{trigger}</DrawerTrigger> : null}
        <DrawerContent {...describedByProps(Boolean(description))}>
          <DrawerHeader closeLabel={closeLabel}>
            <DrawerTitle>{title}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          {children ? <DrawerBody>{children}</DrawerBody> : null}
          {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
        </DrawerContent>
      </Drawer>
    );
  }

  const blockDismiss = (event: Event) => {
    if (!dismissible) event.preventDefault();
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        size={size}
        {...describedByProps(Boolean(description))}
        onEscapeKeyDown={blockDismiss}
        onPointerDownOutside={blockDismiss}
      >
        <DialogHeader closeLabel={closeLabel}>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children ? <DialogBody>{children}</DialogBody> : null}
        {footer ? (
          <DialogFooter className="flex-row-reverse justify-start">{footer}</DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
