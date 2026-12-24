import type { SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useBaskets } from "@/entities/basket";
import { useWeekOptions } from "@/entities/dashboard";
import { useChains } from "@/entities/location";
import { regionSelectOption, useRegions } from "@/entities/region";
import { localizedName, useWidgetData } from "@/entities/widget";
import type { WidgetFilters } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { LOOKUP_PAGE_SIZE, UNSET, weekKey } from "../../model/options";
import { SelectFilter } from "./SelectFilter";
import { searchKeywords } from "@/shared/lib/search-keywords";

export interface FilterFieldProps {
  value: WidgetFilters;
  onChange: (next: WidgetFilters) => void;
}

/** Заменить одно поле фильтров; `UNSET` — значение по умолчанию (поле уйдёт при сохранении). */
function patch(
  value: WidgetFilters,
  key: "region_id" | "basket_id" | "chain_id" | "category_id",
  next: string,
): WidgetFilters {
  return { ...value, [key]: next === UNSET ? undefined : next };
}

/** Регион: «Как в шапке» (не задан) или один из своих регионов. */
export function RegionFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  const options: SelectOption[] = [
    { value: UNSET, label: t("widgets.option.region_header") },
    ...(regions.data ?? []).map((region) => regionSelectOption(region, locale)),
  ];
  return (
    <SelectFilter
      label={t("widgets.filter.region_id")}
      hint={t("widgets.hint.region_id")}
      options={options}
      searchable
      value={value.region_id ?? UNSET}
      onChange={(next) => onChange(patch(value, "region_id", next))}
    />
  );
}

/** Корзина: все или одна из действующих. */
export function BasketFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const baskets = useBaskets({ page: 1, page_size: LOOKUP_PAGE_SIZE });
  const options: SelectOption[] = [
    { value: UNSET, label: t("widgets.option.all_baskets") },
    ...(baskets.data?.items ?? []).map((basket) => ({ value: basket.id, label: basket.name })),
  ];
  return (
    <SelectFilter
      label={t("widgets.filter.basket_id")}
      searchable
      options={options}
      value={value.basket_id ?? UNSET}
      onChange={(next) => onChange(patch(value, "basket_id", next))}
    />
  );
}

/** Сеть или базар конкурента: все или одна. */
export function ChainFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const chains = useChains({ status: "active", page_size: LOOKUP_PAGE_SIZE });
  const options: SelectOption[] = [
    { value: UNSET, label: t("widgets.option.all_chains") },
    ...(chains.data?.items ?? []).map((chain) => ({ value: chain.id, label: chain.name })),
  ];
  return (
    <SelectFilter
      label={t("widgets.filter.chain_id")}
      searchable
      options={options}
      value={value.chain_id ?? UNSET}
      onChange={(next) => onChange(patch(value, "chain_id", next))}
    />
  );
}

/**
 * Категория: варианты — категории с ценами в последней волне (виджет «Цены по категориям»):
 * справочник категорий доступен только суперадмину, а этот список — всем офисным ролям.
 */
export function CategoryFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const source = useWidgetData("category_prices", {});
  const categories =
    source.data?.type === "category_prices"
      ? source.data.categories.flatMap((item) => (item.category ? [item.category] : []))
      : [];
  const options: SelectOption[] = [
    { value: UNSET, label: t("widgets.option.all_categories") },
    ...categories.map((category) => ({
      value: category.id,
      label: localizedName(category, locale),
      keywords: searchKeywords(category),
    })),
  ];
  return (
    <SelectFilter
      label={t("widgets.filter.category_id")}
      searchable
      options={options}
      value={value.category_id ?? UNSET}
      onChange={(next) => onChange(patch(value, "category_id", next))}
    />
  );
}

/** Волна: последняя (не задана) или неделя волн — `iso_year` + `number`. */
export function WaveFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const { weeks } = useWeekOptions();
  const options: SelectOption[] = [
    { value: UNSET, label: t("widgets.option.latest_wave") },
    ...weeks.map((week) => ({
      value: weekKey(week.isoYear, week.number),
      label: t("dashboard_screen.week_option", { number: week.number, year: week.isoYear }),
    })),
  ];
  const current =
    value.iso_year !== undefined && value.number !== undefined
      ? weekKey(value.iso_year, value.number)
      : UNSET;
  const select = (next: string) => {
    const week = weeks.find((item) => weekKey(item.isoYear, item.number) === next);
    onChange({ ...value, wave_id: undefined, iso_year: week?.isoYear, number: week?.number });
  };
  return (
    <SelectFilter
      label={t("widgets.filter.wave")}
      hint={t("widgets.hint.wave")}
      options={options}
      value={current}
      onChange={select}
    />
  );
}
