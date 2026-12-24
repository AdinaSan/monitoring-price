import { ResponsiveSelect, Segment } from "@pm/ui";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { regionSelectOption, useRegions } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import { ALL_REGIONS, EXPORT_SCOPES, type ExportFormValues } from "../model/export-schema";

/** «Какие цены»: утверждённые или все внесённые, регион. */
export function PricesFields({ control }: { control: Control<ExportFormValues> }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  return (
    <>
      <Controller
        control={control}
        name="scope"
        render={({ field }) => (
          <Segment
            aria-label={t("export_screen.step_prices")}
            layout="block"
            options={EXPORT_SCOPES.map((scope) => ({
              value: scope,
              label: t(`export_screen.scope_${scope}`),
            }))}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="region"
        render={({ field }) => (
          <ResponsiveSelect
            title={t("export_screen.region")}
            searchable
            placeholder={t("export_screen.all_regions")}
            options={[
              { value: ALL_REGIONS, label: t("export_screen.all_regions") },
              ...(regions.data ?? []).map((region) => regionSelectOption(region, locale)),
            ]}
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
    </>
  );
}
