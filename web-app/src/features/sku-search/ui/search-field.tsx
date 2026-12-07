import { useTranslation } from "react-i18next";
import { Icon, IconButton, Input, appIcons, cn } from "@pm/ui";

export interface SearchFieldProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Нажатие на кнопку сканера. Без обработчика кнопка скрыта (сканер — этап 2). */
  onScan?: () => void;
  className?: string;
}

/**
 * Залитое поле поиска SKU по названию и SAP-коду со встроенной кнопкой сканера справа
 * (отделена линией `border`). Фокус рисует контейнер, а не само поле.
 */
export function SearchField({ value, onValueChange, onScan, className }: SearchFieldProps) {
  const { t } = useTranslation();
  return (
    <div
      data-slot="search-field"
      className={cn(
        "flex min-h-control-md items-center gap-2 overflow-hidden rounded-field border border-transparent bg-surface-2 pl-3 text-text-secondary",
        "focus-within:border-ink focus-within:bg-surface-1",
        className,
      )}
    >
      <Icon icon={appIcons.search} />
      <Input
        type="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={t("app.sku.search_placeholder")}
        aria-label={t("common.search")}
        className="min-h-0 flex-1 rounded-none border-0 bg-transparent p-0 hover:bg-transparent focus:border-0 focus:bg-transparent"
      />
      {onScan ? (
        <span className="flex border-l border-border">
          <IconButton
            icon={appIcons.scan}
            label={t("common.scan")}
            onClick={onScan}
            className="rounded-none text-ink"
          />
        </span>
      ) : null}
    </div>
  );
}
