import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName } from "@/entities/region";
import type { Region } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface RegionChipsProps {
  regions: readonly Region[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** «Все регионы»: доступ ко всем регионам, включая добавленные позже; отдельные регионы тогда скрыты. */
  allRegions: boolean;
  onAllRegionsChange: (next: boolean) => void;
  invalid?: boolean;
}

/** Мультивыбор регионов кнопками-переключателями (RolesAssign): выбранные — чёрные, остальные — белые. */
export function RegionChips({
  regions,
  value,
  onChange,
  allRegions,
  onAllRegionsChange,
  invalid,
}: RegionChipsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  return (
    <div role="group" aria-label={t("staff.regions_label")} className="flex flex-wrap gap-2">
      <Button
        variant={allRegions ? "primary" : "secondary"}
        aria-pressed={allRegions}
        aria-invalid={invalid ? true : undefined}
        onClick={() => onAllRegionsChange(!allRegions)}
      >
        {t("staff.all_regions")}
      </Button>
      {(allRegions ? [] : regions).map((region) => {
        const on = value.includes(region.id);
        return (
          <Button
            key={region.id}
            variant={on ? "primary" : "secondary"}
            aria-pressed={on}
            aria-invalid={invalid ? true : undefined}
            onClick={() => toggle(region.id)}
          >
            {regionName(region, locale)}
          </Button>
        );
      })}
    </div>
  );
}
