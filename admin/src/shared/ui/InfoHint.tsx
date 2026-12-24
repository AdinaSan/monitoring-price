import {
  appIcons,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResponsiveDialog,
  useIsMobile,
} from "@pm/ui";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useHintPopover } from "./use-hint-popover";

interface InfoHintProps {
  /** Что объясняем: «PI», «Черновик». Заголовок окошка; входит в подпись кнопки. */
  title: string;
  /** Подпись кнопки, если «Что значит «…»» не подходит по смыслу. */
  label?: string;
  children: ReactNode;
}

/**
 * Кнопка «i» рядом с непонятным словом. На компьютере окошко открывается наведением, фокусом с клавиатуры
 * или нажатием (тогда остаётся открытым), на телефоне — шторка снизу по нажатию.
 */
export function InfoHint({ title, label, children }: InfoHintProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const contentId = useId();
  const hint = useHintPopover();
  const name = label ?? t("hints.open", { term: title });
  if (isMobile) {
    return (
      <ResponsiveDialog
        title={title}
        closeLabel={t("header.close")}
        trigger={<IconButton icon={appIcons.info} label={name} />}
      >
        <div className="flex flex-col gap-2 text-body">{children}</div>
      </ResponsiveDialog>
    );
  }
  return (
    <Popover open={hint.open} onOpenChange={hint.onOpenChange}>
      <PopoverTrigger asChild>
        <IconButton
          icon={appIcons.info}
          label={name}
          // Окошко уже появляется при наведении: системная подсказка легла бы поверх него.
          title=""
          aria-describedby={hint.open ? contentId : undefined}
          {...hint.triggerProps}
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label={title}
        className="flex max-w-sm flex-col gap-2 text-body"
        {...hint.contentProps}
      >
        <p className="text-body-strong">{title}</p>
        <div id={contentId} className="flex flex-col gap-2">
          {children}
        </div>
      </PopoverContent>
    </Popover>
  );
}
