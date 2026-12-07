import type { ReactElement, ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/dropdown-menu";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../components/drawer";
import { Separator } from "../components/separator";
import { useControllableState } from "../hooks/use-controllable-state";
import { useIsMobile } from "../hooks/use-is-mobile";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { isMenuAction, type MenuAction, type MenuEntry } from "./menu-types";
import { describedByProps } from "./types";

export interface ResponsiveMenuProps {
  /** Кнопка, открывающая меню (обычно `IconButton` «Ещё»). */
  trigger: ReactElement;
  /** Заголовок шторки на мобильном и подпись меню для скринридера на десктопе. */
  title: ReactNode;
  /** Подпись меню для скринридера, если `title` не строка. */
  "aria-label"?: string;
  items: readonly MenuEntry[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Выравнивание выпадающего меню на десктопе. */
  align?: "start" | "center" | "end";
}

function SheetAction({ item, onPick }: { item: MenuAction; onPick: (item: MenuAction) => void }) {
  return (
    <button
      type="button"
      disabled={item.disabled}
      onClick={() => onPick(item)}
      className={cn(
        "flex min-h-control-lg w-full cursor-pointer items-center gap-3 rounded-field px-2 text-left text-item text-ink",
        "hover:bg-surface-2 focus-visible:focus-ring-inset disabled:cursor-default disabled:text-text-tertiary",
      )}
    >
      {item.icon ? <Icon icon={item.icon} tone={item.destructive ? "danger" : "inherit"} /> : null}
      <span className="min-w-0 flex-1">{item.label}</span>
    </button>
  );
}

/**
 * Меню действий: на десктопе — DropdownMenu у кнопки, на мобильном — шторка со списком пунктов ≥52px.
 * Пункты передаются данными, поэтому экран не знает, где открыто меню.
 */
export function ResponsiveMenu({
  trigger,
  title,
  items,
  open,
  onOpenChange,
  align = "end",
  "aria-label": ariaLabel,
}: ResponsiveMenuProps) {
  const isMobile = useIsMobile();
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });
  const label = ariaLabel ?? (typeof title === "string" ? title : undefined);

  const pick = (item: MenuAction) => {
    setOpen(false);
    item.onSelect();
  };

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent {...describedByProps(false)}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="gap-0.5 px-2">
            {items.map((entry) =>
              isMenuAction(entry) ? (
                <SheetAction key={entry.id} item={entry} onPick={pick} />
              ) : (
                <Separator key={entry.id} className="my-1" />
              ),
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} aria-label={label}>
        {items.map((entry) =>
          isMenuAction(entry) ? (
            <DropdownMenuItem
              key={entry.id}
              disabled={entry.disabled}
              destructive={entry.destructive}
              onSelect={() => entry.onSelect()}
            >
              {entry.icon ? <Icon icon={entry.icon} /> : null}
              {entry.label}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuSeparator key={entry.id} />
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
