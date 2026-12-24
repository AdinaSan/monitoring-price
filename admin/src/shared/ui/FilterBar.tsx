import { appIcons, Button, Card, Icon, ResponsiveDialog, useIsMobile } from "@pm/ui";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

export interface FilterChip {
  id: string;
  /** Что выбрано: «Без штрихкода», «SAP». */
  label: string;
  onRemove: () => void;
}

interface FilterBarProps {
  /** Главное на экране — поиск или один выбор: видно всегда. */
  children: ReactNode;
  /** Остальные фильтры: на компьютере раскрываются под строкой, на телефоне — шторкой. */
  filters: ReactNode;
  /** Выбранные фильтры: видны и снимаются по одному, даже когда список фильтров закрыт. */
  chips: readonly FilterChip[];
  onReset: () => void;
}

/** Строка поиска с кнопкой «Фильтры»: на виду одно поле, редкие фильтры — по кнопке, выбранные — метками. */
export function FilterBar({ children, filters, chips, onReset }: FilterBarProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = (
    <Button
      variant="secondary"
      className="shrink-0"
      {...(isMobile
        ? {}
        : {
            "aria-expanded": open,
            "aria-controls": open ? panelId : undefined,
            onClick: () => setOpen(!open),
          })}
    >
      <Icon icon={appIcons.filter} />
      {chips.length > 0 ? t("filters.open_count", { n: chips.length }) : t("filters.open")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">{children}</div>
        {isMobile ? (
          <ResponsiveDialog
            open={open}
            onOpenChange={setOpen}
            title={t("filters.open")}
            closeLabel={t("header.close")}
            trigger={button}
            footer={
              <>
                <Button onClick={() => setOpen(false)}>{t("filters.done")}</Button>
                <Button variant="secondary" disabled={chips.length === 0} onClick={onReset}>
                  {t("filters.reset")}
                </Button>
              </>
            }
          >
            <div className="flex flex-col gap-3">{filters}</div>
          </ResponsiveDialog>
        ) : (
          button
        )}
      </div>
      {open && !isMobile ? (
        <Card
          id={panelId}
          aria-label={t("filters.open")}
          className="grid items-start gap-3 md:grid-cols-2 md:p-4 xl:grid-cols-3"
        >
          {filters}
        </Card>
      ) : null}
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <ul aria-label={t("filters.active")} className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.id}>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="flex min-h-tap cursor-pointer items-center gap-2 rounded-pill bg-surface-1 px-4 text-left text-body break-words hover:bg-surface-2 focus-visible:focus-ring md:min-h-control-sm"
                >
                  <span className="sr-only">{t("filters.remove", { name: chip.label })}</span>
                  <span aria-hidden>{chip.label}</span>
                  <Icon icon={appIcons.close} size="sm" />
                </button>
              </li>
            ))}
          </ul>
          <Button variant="link" onClick={onReset}>
            {t("filters.reset")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
