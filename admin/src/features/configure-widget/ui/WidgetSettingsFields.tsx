import { Segment } from "@pm/ui";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { orderedFilters } from "@/entities/widget";
import type { WidgetCatalogItem, WidgetFilterKey, WidgetSize } from "@/shared/api";
import type { WidgetSettings } from "../model/use-settings-form";
import { CompareFilter, LimitFilter, SortFilter, WeeksFilter } from "./fields/ChoiceFilters";
import {
  BasketFilter,
  CategoryFilter,
  ChainFilter,
  RegionFilter,
  WaveFilter,
  type FilterFieldProps,
} from "./fields/LookupFilters";
import { SkuFilter } from "./fields/SkuFilter";

const FIELDS: Readonly<
  Record<Exclude<WidgetFilterKey, "sku_id">, (props: FilterFieldProps) => React.JSX.Element>
> = {
  region_id: RegionFilter,
  basket_id: BasketFilter,
  chain_id: ChainFilter,
  category_id: CategoryFilter,
  wave: WaveFilter,
  weeks: WeeksFilter,
  compare: CompareFilter,
  limit: LimitFilter,
  sort: SortFilter,
};

interface WidgetSettingsFieldsProps {
  item: WidgetCatalogItem;
  control: Control<WidgetSettings>;
  /** Название SKU, если уже известно (из данных виджета на дашборде). */
  skuName?: string;
  /** Показать ошибки обязательных полей (после попытки сохранить). */
  showErrors?: boolean;
}

/**
 * Настройки виджета (макет Widgets, «Настройки виджета»): поля фильтров из каталога для этого типа
 * и «Размер на дашборде» — только допустимые размеры. На мобильных все виджеты во всю ширину.
 */
export function WidgetSettingsFields({
  item,
  control,
  skuName,
  showErrors,
}: WidgetSettingsFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <Controller
        control={control}
        name="filters"
        render={({ field }) => (
          <>
            {orderedFilters(item).map((key) => {
              if (key === "sku_id") {
                return (
                  <SkuFilter
                    key={key}
                    value={field.value}
                    onChange={field.onChange}
                    skuName={skuName}
                    invalid={showErrors}
                  />
                );
              }
              const Field = FIELDS[key];
              return <Field key={key} value={field.value} onChange={field.onChange} />;
            })}
          </>
        )}
      />
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("widgets.size_label")}</span>
        <Controller
          control={control}
          name="size"
          render={({ field }) => (
            <Segment<WidgetSize>
              aria-label={t("widgets.size_label")}
              layout="block"
              options={item.sizes.map((size) => ({
                value: size,
                label: t(`widgets.size.${size}`),
              }))}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      </div>
    </div>
  );
}
