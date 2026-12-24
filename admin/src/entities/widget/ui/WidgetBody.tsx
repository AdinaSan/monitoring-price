import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { WidgetCatalogItem, WidgetFilters } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { useWidgetData } from "../api/use-widgets";
import { isForeignRegion } from "../model/empty-state";
import { missingRequired } from "../model/filters";
import { WidgetEmpty } from "./WidgetEmpty";
import { WidgetView } from "./WidgetView";

interface WidgetBodyProps {
  item: WidgetCatalogItem;
  /** Фильтры запроса (уже с регионом шапки, если нужно). */
  filters: WidgetFilters;
  /** Открыть настройки виджета; без него (предпросмотр каталога) настройки и так на экране. */
  onOpenSettings?: () => void;
}

/**
 * Данные виджета с состояниями: не выбран обязательный фильтр, загрузка, ошибка, пусто —
 * с причиной и следующим шагом, иначе — представление типа.
 */
export function WidgetBody({ item, filters, onOpenSettings }: WidgetBodyProps) {
  const { t } = useTranslation();
  const ready = missingRequired(item, filters).length === 0;
  const query = useWidgetData(item.type, filters, ready);
  if (!ready) return <WidgetEmpty reason="needs_sku" onOpenSettings={onOpenSettings} />;
  if (query.isPending) {
    return (
      <div role="status" aria-label={t("common.loading")} className="flex grow flex-col">
        <Skeleton className="min-h-40 w-full grow rounded-card" />
      </div>
    );
  }
  if (isForeignRegion(query.error)) {
    return <WidgetEmpty reason="no_access" onOpenSettings={onOpenSettings} />;
  }
  if (query.error) {
    return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data } = query;
  return (
    <div
      className="@container flex min-w-0 grow flex-col"
      aria-busy={query.isFetching || undefined}
    >
      {data.empty_reason ? (
        <WidgetEmpty
          reason={data.empty_reason}
          compare={"compare" in data ? data.compare : undefined}
          onOpenSettings={onOpenSettings}
        />
      ) : (
        <WidgetView data={data} />
      )}
    </div>
  );
}
