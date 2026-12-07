import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { RegionCitySelect } from "@/entities/location";
import { CHAIN_KINDS, type LocationStatus } from "@/shared/api";
import { SearchField } from "@/shared/ui";
import { ANY, type StoreFilterValues } from "../model/use-store-filters";

const STATUSES: readonly LocationStatus[] = ["active", "all", "archived"];

interface StoreFiltersProps {
  values: StoreFilterValues;
  onChange: (patch: Partial<StoreFilterValues>) => void;
}

function isPair(value: string): value is StoreFilterValues["pair"] {
  return value === "true" || value === "false" || value === ANY;
}

/** Поиск и фильтры маркетов: регион → город, вид (сеть / базар), наличие пары, архив. */
export function StoreFilters({ values, onChange }: StoreFiltersProps) {
  const { t } = useTranslation();
  const kinds: SelectOption[] = [
    { value: ANY, label: t("locations.kind_any") },
    ...CHAIN_KINDS.map((kind) => ({ value: kind, label: t(`locations.kind_${kind}`) })),
  ];
  const pairs: SelectOption[] = [
    { value: ANY, label: t("locations.pair_any") },
    { value: "true", label: t("locations.pair_yes") },
    { value: "false", label: t("locations.pair_no") },
  ];
  const statuses: SelectOption[] = STATUSES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));
  return (
    <div className="flex flex-col gap-3">
      <SearchField
        value={values.q}
        onChange={(q) => onChange({ q })}
        label={t("locations.store_search")}
        placeholder={t("locations.store_search")}
      />
      <RegionCitySelect
        withAny
        regionId={values.regionId}
        cityId={values.cityId}
        onRegionChange={(regionId) => onChange({ regionId })}
        onCityChange={(cityId) => onChange({ cityId })}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <ResponsiveSelect
          title={t("locations.f_kind")}
          placeholder={t("locations.kind_any")}
          options={kinds}
          value={values.kind}
          onValueChange={(next) => onChange({ kind: CHAIN_KINDS.find((k) => k === next) ?? ANY })}
        />
        <ResponsiveSelect
          title={t("locations.filter_pair")}
          placeholder={t("locations.pair_any")}
          options={pairs}
          value={values.pair}
          onValueChange={(next) => isPair(next) && onChange({ pair: next })}
        />
        <ResponsiveSelect
          title={t("locations.filter_status")}
          placeholder={t("settings_common.archive_active")}
          options={statuses}
          value={values.status}
          onValueChange={(next) =>
            onChange({ status: STATUSES.find((s) => s === next) ?? "active" })
          }
        />
      </div>
    </div>
  );
}
