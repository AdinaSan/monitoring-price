import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { MiniPreview } from "@/entities/widget";
import type { WidgetCatalogItem } from "@/shared/api";

interface CatalogCardProps {
  item: WidgetCatalogItem;
  selected: boolean;
  onDashboard: boolean;
  onSelect: () => void;
}

/** Карточка каталога (макет Widgets): название, описание, «На дашборде» и мини-превью вида графика. */
export function CatalogCard({ item, selected, onDashboard, onSelect }: CatalogCardProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex min-h-tap flex-col gap-3 rounded-card border-2 border-transparent bg-surface-1 p-4 text-left",
        "hover:border-border focus-visible:focus-ring aria-pressed:border-ink",
      )}
    >
      <span className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-body-strong">{t(`widgets.${item.type}.title`)}</span>
          <span className="text-label text-text-secondary">
            {t(`widgets.${item.type}.description`)}
          </span>
        </span>
        {onDashboard ? (
          <StatusTag status="checked" icon={false}>
            {t("widgets.on_dashboard")}
          </StatusTag>
        ) : null}
      </span>
      <MiniPreview type={item.type} />
    </button>
  );
}
