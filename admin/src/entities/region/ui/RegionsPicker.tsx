import { ChoiceCheckbox, ResponsiveMultiSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Region } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { regionSelectOption } from "../lib/region-option";

interface RegionsPickerProps {
  regions: readonly Region[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** «Все регионы»: доступ ко всем регионам, включая добавленные позже; выбор отдельных регионов тогда скрыт. */
  allRegions: boolean;
  onAllRegionsChange: (next: boolean) => void;
  /** Предлагать «Все регионы» (по умолчанию да): менеджеру своих регионов этот выбор недоступен. */
  canChooseAll?: boolean;
  invalid?: boolean;
}

/**
 * Регионы сотрудника или оператора (RolesAssign): сверху отдельный выбор «Все регионы» (включая будущие),
 * под ним — мультивыбор конкретных регионов с поиском по RU/UZ/EN. Одно исключает другое:
 * при «Все регионы» список скрыт, отмеченные регионы на сервер не уходят.
 */
export function RegionsPicker({
  regions,
  value,
  onChange,
  allRegions,
  onAllRegionsChange,
  canChooseAll = true,
  invalid,
}: RegionsPickerProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const options = regions.map((region) => regionSelectOption(region, locale));

  return (
    <div className="flex flex-col gap-2">
      {canChooseAll ? (
        <ChoiceCheckbox
          label={t("staff.all_regions")}
          meta={t("staff.all_regions_hint")}
          checked={allRegions}
          aria-invalid={invalid && !allRegions ? true : undefined}
          onCheckedChange={(next) => onAllRegionsChange(next === true)}
          className="border-b-0"
        />
      ) : null}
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
