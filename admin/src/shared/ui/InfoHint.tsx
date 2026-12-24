import {
  appIcons,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResponsiveDialog,
  useIsMobile,
} from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface InfoHintProps {
  /** Что объясняем: «PI», «Черновик». Входит в подпись кнопки. */
  title: string;
  children: ReactNode;
}

/** Кнопка «i» рядом с непонятным словом: на компьютере — поповер, на телефоне — шторка снизу. */
export function InfoHint({ title, children }: InfoHintProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const button = <IconButton icon={appIcons.info} label={t("hints.open", { term: title })} />;
  if (isMobile) {
    return (
      <ResponsiveDialog title={title} closeLabel={t("header.close")} trigger={button}>
        <div className="text-body">{children}</div>
      </ResponsiveDialog>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent aria-label={title} className="flex max-w-sm flex-col gap-1 text-body">
        <p className="text-body-strong">{title}</p>
        {children}
      </PopoverContent>
    </Popover>
  );
}
