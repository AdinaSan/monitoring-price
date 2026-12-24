import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { choiceList, MiniPreview } from "@/entities/widget";
import type { WidgetCatalogItem } from "@/shared/api";

interface CatalogCardProps {
  item: WidgetCatalogItem;
  selected: boolean;
  onDashboard: boolean;
  onSelect: () => void;
}

/**
 * Карточка каталога: название, «Для чего», «Можно выбрать» (из настроек виджета), «Пример»,
 * «На дашборде» и мини-превью вида графика (на телефоне превью скрыто — список короче).
 */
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
        <span className="min-w-0 flex-1 text-body-strong">{t(`widgets.${item.type}.title`)}</span>
        {onDashboard ? (
          <StatusTag status="checked" icon={false}>
            {t("widgets.on_dashboard")}
          </StatusTag>
        ) : null}
      </span>
      <span className="flex flex-col gap-2">
        {[
          { label: t("widgets.card.purpose"), text: t(`widgets.${item.type}.description`) },
          { label: t("widgets.card.choices"), text: choiceList(item, t) },
          { label: t("widgets.card.example"), text: t(`widgets.${item.type}.example`) },
        ].map((row) => (
          <span key={row.label} className="text-label">
            <span className="text-text-secondary">{row.label}: </span>
            {row.text}
          </span>
        ))}
      </span>
      <span className="hidden md:block">
        <MiniPreview type={item.type} />
      </span>
    </button>
  );
}
