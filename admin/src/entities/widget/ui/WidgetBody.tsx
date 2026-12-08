import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { WidgetCatalogItem, WidgetFilters } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { useWidgetData } from "../api/use-widgets";
import { missingRequired } from "../model/filters";
import { WidgetNote } from "./parts/KpiRow";
import { WidgetView } from "./WidgetView";

interface WidgetBodyProps {
  item: WidgetCatalogItem;
  /** Фильтры запроса (уже с регионом шапки, если нужно). */
  filters: WidgetFilters;
}

/**
 * Данные виджета с состояниями: не хватает обязательного фильтра (SKU) — подсказка, загрузка —
 * скелетон, ошибка — плашка с «Повторить», иначе — представление типа.
 */
export function WidgetBody({ item, filters }: WidgetBodyProps) {
  const { t } = useTranslation();
  const ready = missingRequired(item, filters).length === 0;
  const query = useWidgetData(item.type, filters, ready);
  if (!ready) return <WidgetNote>{t("widgets.state.needs_sku")}</WidgetNote>;
  if (query.isPending) {
    return (
      <div role="status" aria-label={t("common.loading")}>
        <Skeleton className="h-40 w-full rounded-card" />
      </div>
    );
  }
  if (query.error) {
    return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  return (
    <div className="@container" aria-busy={query.isFetching || undefined}>
      <WidgetView data={query.data} />
    </div>
  );
}
