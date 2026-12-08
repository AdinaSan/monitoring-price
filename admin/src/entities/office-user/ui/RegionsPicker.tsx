import { ChoiceCheckbox, ResponsiveMultiSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionSelectOption } from "@/entities/region";
import type { Region } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface RegionsPickerProps {
  regions: readonly Region[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** «Все регионы»: доступ ко всем регионам, включая добавленные позже; выбор отдельных регионов тогда скрыт. */
  allRegions: boolean;
  onAllRegionsChange: (next: boolean) => void;
  invalid?: boolean;
}

/**
 * Регионы сотрудника (RolesAssign): сверху отдельный выбор «Все регионы» (включая будущие),
 * под ним — мультивыбор конкретных регионов с поиском по RU/UZ/EN. Одно исключает другое:
 * при «Все регионы» список скрыт, отмеченные регионы на сервер не уходят.
 */
export function RegionsPicker({
  regions,
  value,
  onChange,
  allRegions,
  onAllRegionsChange,
  invalid,
}: RegionsPickerProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const options = regions.map((region) => regionSelectOption(region, locale));

  return (
    <div className="flex flex-col gap-2">
      <ChoiceCheckbox
        label={t("staff.all_regions")}
        meta={t("staff.all_regions_hint")}
        checked={allRegions}
        aria-invalid={invalid && !allRegions ? true : undefined}
        onCheckedChange={(next) => onAllRegionsChange(next === true)}
        className="border-b-0"
      />
      {allRegions ? null : (
        <ResponsiveMultiSelect
          title={t("staff.regions_label")}
          placeholder={t("staff.regions_placeholder")}
          options={options}
          value={value}
          onValueChange={onChange}
          invalid={invalid}
        />
      )}
    </div>
  );
}
