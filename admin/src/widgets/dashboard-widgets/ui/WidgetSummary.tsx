import { appIcons, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { collectionPeriod, filterLine } from "@/entities/widget";
import type { WidgetCatalogItem, WidgetData, WidgetFilters } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useFilterNames } from "../model/use-filter-names";

interface WidgetSummaryProps {
  item: WidgetCatalogItem;
  filters: WidgetFilters;
  data: WidgetData | undefined;
  /** Не выбран обязательный фильтр — перечислять нечего. */
  ready: boolean;
  /** Сбор закреплён в настройках виджета: панель периода на него не действует. */
  pinned: boolean;
}

/** Под заголовком виджета: что он показывает, какие фильтры применены и закреплён ли сбор. */
export function WidgetSummary({ item, filters, data, ready, pinned }: WidgetSummaryProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const names = useFilterNames(filters);
  const line = ready ? filterLine({ item, filters, data, names, pinned, t, locale }) : "";
  const period = pinned ? collectionPeriod(filters, data, locale) : undefined;
  return (
    <div className="-mt-3 flex min-w-0 flex-col gap-1">
      <p className="text-label text-text-secondary">{t(`widgets.${item.type}.caption`)}</p>
      {line ? (
        <p data-filter-line title={line} className="line-clamp-2 text-label md:line-clamp-1">
          {line}
        </p>
      ) : null}
      {pinned ? (
        <p data-pinned className="flex items-center gap-1 text-label">
          <Icon icon={appIcons.lock} size="xs" />
          {period ? t("widgets.pinned", { period }) : t("widgets.pinned_unknown")}
        </p>
      ) : null}
    </div>
  );
}
