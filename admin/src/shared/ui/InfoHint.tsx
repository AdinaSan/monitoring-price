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

/** Заголовок и значок в одну строку; без заголовка — просто значок. */
const GROUP_CLASS = "inline-flex min-w-0 items-center gap-1";

interface InfoHintProps {
  /** Что объясняем: «PI», «Черновик». Заголовок окошка; входит в подпись кнопки. */
  title: string;
  /** Подпись кнопки, если «Что значит «…»» не подходит по смыслу. */
  label?: string;
  /**
   * Заголовок, к которому относится подсказка. Передан — окошко открывается и при наведении на сам
   * заголовок, а не только на значок: человек ведёт курсор к названию, а не ищет «i».
   */
  heading?: ReactNode;
  children: ReactNode;
}

/**
 * Кнопка «i» рядом с непонятным словом или заголовком. На компьютере окошко открывается наведением
 * (на заголовок или значок), фокусом с клавиатуры или нажатием (тогда остаётся открытым),
 * на телефоне — шторка снизу по нажатию на значок.
 */
export function InfoHint({ title, label, heading, children }: InfoHintProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const contentId = useId();
  const hint = useHintPopover();
  const name = label ?? t("hints.open", { term: title });
  if (isMobile) {
    return (
      <div className={GROUP_CLASS}>
        {heading}
        <ResponsiveDialog
          title={title}
          closeLabel={t("header.close")}
          trigger={<IconButton icon={appIcons.info} label={name} />}
        >
          <div className="flex flex-col gap-2 text-body">{children}</div>
        </ResponsiveDialog>
      </div>
    );
  }
  const { onPointerEnter, onPointerLeave, ...buttonProps } = hint.triggerProps;
  return (
    <Popover open={hint.open} onOpenChange={hint.onOpenChange}>
      {/* Наведение ловит вся группа «заголовок + значок»; фокус и нажатие остаются у кнопки. */}
      <div className={GROUP_CLASS} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
        {heading ? <div className="min-w-0 cursor-help">{heading}</div> : null}
        <PopoverTrigger asChild>
          <IconButton
            icon={appIcons.info}
            label={name}
            // Окошко уже появляется при наведении: системная подсказка легла бы поверх него.
            title=""
            aria-describedby={hint.open ? contentId : undefined}
            {...buttonProps}
          />
        </PopoverTrigger>
      </div>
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
