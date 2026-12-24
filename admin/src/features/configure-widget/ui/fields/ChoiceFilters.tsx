import { useTranslation } from "react-i18next";
import { DEFAULT_LIMIT, DEFAULT_WEEKS } from "@/entities/widget";
import {
  OPERATOR_RATING_SORTS,
  PRICE_COMPARISONS,
  type OperatorRatingSort,
  type PriceComparison,
} from "@/shared/api";
import { LIMIT_OPTIONS, WEEKS_OPTIONS } from "../../model/options";
import type { FilterFieldProps } from "./LookupFilters";
import { SelectFilter } from "./SelectFilter";

/** Период: последние N недель (по умолчанию 12). */
export function WeeksFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  return (
    <SelectFilter
      label={t("widgets.filter.weeks")}
      hint={t("widgets.hint.weeks")}
      options={WEEKS_OPTIONS.map((weeks) => ({
        value: String(weeks),
        label: t("widgets.option.weeks", { count: weeks }),
      }))}
      value={String(value.weeks ?? DEFAULT_WEEKS)}
      onChange={(next) => onChange({ ...value, weeks: Number(next) })}
    />
  );
}

/** Сколько позиций показать (по умолчанию 10). */
export function LimitFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  return (
    <SelectFilter
      label={t("widgets.filter.limit")}
      hint={t("widgets.hint.limit")}
      options={LIMIT_OPTIONS.map((limit) => ({
        value: String(limit),
        label: t("widgets.option.limit", { count: limit }),
      }))}
      value={String(value.limit ?? DEFAULT_LIMIT)}
      onChange={(next) => onChange({ ...value, limit: Number(next) })}
    />
  );
}

/** С чем сравнивать цену: прошлая волна (по умолчанию) или месяц назад. */
export function CompareFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const pick = (next: string) => {
    const found = PRICE_COMPARISONS.find((item): item is PriceComparison => item === next);
    if (found) onChange({ ...value, compare: found });
  };
  return (
    <SelectFilter
      label={t("widgets.filter.compare")}
      hint={t("widgets.hint.compare")}
      options={PRICE_COMPARISONS.map((item) => ({
        value: item,
        label: t(`widgets.compare.${item}`),
      }))}
      value={value.compare ?? "previous_wave"}
      onChange={pick}
    />
  );
}

/** Показатель рейтинга операторов (по умолчанию — проверено SKU). */
export function SortFilter({ value, onChange }: FilterFieldProps) {
  const { t } = useTranslation();
  const pick = (next: string) => {
    const found = OPERATOR_RATING_SORTS.find((item): item is OperatorRatingSort => item === next);
    if (found) onChange({ ...value, sort: found });
  };
  return (
    <SelectFilter
      label={t("widgets.filter.sort")}
      hint={t("widgets.hint.sort")}
      options={OPERATOR_RATING_SORTS.map((item) => ({
        value: item,
        label: t(`widgets.sort.${item}`),
      }))}
      value={value.sort ?? "rows"}
      onChange={pick}
    />
  );
}
