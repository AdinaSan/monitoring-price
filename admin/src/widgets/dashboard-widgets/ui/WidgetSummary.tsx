import { useTranslation } from "react-i18next";
import { filterLine } from "@/entities/widget";
import type { WidgetCatalogItem, WidgetData, WidgetFilters } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useFilterNames } from "../model/use-filter-names";

interface WidgetSummaryProps {
  item: WidgetCatalogItem;
  filters: WidgetFilters;
  data: WidgetData | undefined;
  /** Не выбран обязательный фильтр — перечислять нечего. */
  ready: boolean;
}

/** Под заголовком виджета: что он показывает и какие фильтры применены. */
export function WidgetSummary({ item, filters, data, ready }: WidgetSummaryProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const names = useFilterNames(filters);
  const line = ready ? filterLine({ item, filters, data, names, t, locale }) : "";
  return (
    <div className="-mt-3 flex min-w-0 flex-col gap-1">
      <p className="text-label text-text-secondary">{t(`widgets.${item.type}.caption`)}</p>
      {line ? (
        <p data-filter-line title={line} className="line-clamp-2 text-label md:line-clamp-1">
          {line}
        </p>
      ) : null}
    </div>
  );
}
