import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import { useCities, useRegionsAdmin } from "../api/use-regions-cities";
import { cityName } from "../lib/city-name";

const CITIES_PAGE_SIZE = 100;
export const NONE = "none";

interface RegionCitySelectProps {
  regionId: string;
  cityId: string;
  onRegionChange: (regionId: string) => void;
  onCityChange: (cityId: string) => void;
  regionError?: string;
  cityError?: string;
  /** Показывать «Любой» первым пунктом (для фильтров). */
  withAny?: boolean;
  disabled?: boolean;
}

/** Связка «регион → город»: города подгружаются для выбранного региона, при смене региона город сбрасывается. */
export function RegionCitySelect({
  regionId,
  cityId,
  onRegionChange,
  onCityChange,
  regionError,
  cityError,
  withAny = false,
  disabled,
}: RegionCitySelectProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegionsAdmin("active");
  const cities = useCities(
    { region_id: regionId, status: "active", page_size: CITIES_PAGE_SIZE },
    regionId !== NONE,
  );
  const any: SelectOption[] = withAny ? [{ value: NONE, label: t("locations.any") }] : [];
  const regionOptions: SelectOption[] = [
    ...any,
    ...(regions.data ?? []).map((region) => ({
      value: region.id,
      label: regionName(region, locale),
    })),
  ];
  const cityOptions: SelectOption[] = [
    ...any,
    ...(regionId === NONE ? [] : (cities.data?.items ?? [])).map((city) => ({
      value: city.id,
      label: cityName(city, locale),
    })),
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("locations.f_region")}</span>
        <ResponsiveSelect
          title={t("locations.f_region")}
          placeholder={t("locations.pick_region")}
          options={regionOptions}
          value={regionId}
          disabled={disabled}
          invalid={regionError !== undefined}
          onValueChange={(next) => {
            onRegionChange(next);
            onCityChange(NONE);
          }}
        />
        {regionError ? <span className="text-label text-brand-red">{regionError}</span> : null}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("locations.f_city")}</span>
        <ResponsiveSelect
          title={t("locations.f_city")}
          placeholder={t("locations.pick_city")}
          options={cityOptions}
          value={cityId}
          disabled={disabled ?? regionId === NONE}
          invalid={cityError !== undefined}
          onValueChange={onCityChange}
        />
        {cityError ? <span className="text-label text-brand-red">{cityError}</span> : null}
      </div>
    </div>
  );
}
