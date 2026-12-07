import { zodResolver } from "@hookform/resolvers/zod";
import {
  Banner,
  Button,
  Card,
  ChoiceCheckbox,
  ChoiceGroup,
  ChoiceList,
  ResponsiveSelect,
  Segment,
  toast,
  type ChoiceOption,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useCreateExport } from "@/entities/export";
import { regionName, useRegions } from "@/entities/region";
import { describeError, PHOTO_LINK_MODES, type PhotoLinkMode, type Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  ALL_REGIONS,
  EMPTY_EXPORT,
  EXPORT_SCOPES,
  exportSchema,
  exportToRequest,
  type ExportFormValues,
} from "../model/export-schema";
import { FormSection } from "./FormSection";

interface CreateExportFormProps {
  waves: readonly Wave[];
  wavesPending: boolean;
  /** Подпись волны: «KVI · неделя 51». */
  waveLabel: (wave: Wave) => string;
}

/**
 * Форма выгрузки (макет Export): волна, регион, только утверждённые или черновик, листы файла и режим
 * ссылок на фото. «Сформировать xlsx» ставит выгрузку в очередь — готовый файл появится в истории.
 */
export function CreateExportForm({ waves, wavesPending, waveLabel }: CreateExportFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  const create = useCreateExport();
  const schema = useMemo(() => exportSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ExportFormValues>({
    resolver: zodResolver(schema),
    values: { ...EMPTY_EXPORT, wave_id: waves[0]?.id ?? "" },
    resetOptions: { keepDirtyValues: true },
  });

  const regionOptions = [
    { value: ALL_REGIONS, label: t("export_screen.all_regions") },
    ...(regions.data ?? []).map((region) => ({
      value: region.id,
      label: regionName(region, locale),
    })),
  ];
  const photoModes: ChoiceOption<PhotoLinkMode>[] = PHOTO_LINK_MODES.map((mode) => ({
    value: mode,
    label: t(`export_screen.photo_${mode}`),
    meta: t(`export_screen.photo_${mode}_hint`),
  }));

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      await create.mutateAsync(exportToRequest(values));
      toast.success(t("export_screen.queued"));
    } catch (error) {
      setRootError(describeError(error, locale));
    }
  });

  return (
    <Card className="gap-5 p-4 lg:p-6">
      <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)} noValidate>
        <div className="grid gap-4 md:grid-cols-2">
          <FormSection title={t("export_screen.wave")} error={formState.errors.wave_id?.message}>
            <Controller
              control={control}
              name="wave_id"
              render={({ field, fieldState }) => (
                <ResponsiveSelect
                  title={t("export_screen.wave")}
                  placeholder={wavesPending ? "…" : t("export_screen.no_waves")}
                  options={waves.map((wave) => ({ value: wave.id, label: waveLabel(wave) }))}
                  value={field.value === "" ? undefined : field.value}
                  onValueChange={field.onChange}
                  invalid={fieldState.invalid}
                />
              )}
            />
          </FormSection>
          <FormSection title={t("export_screen.region")}>
            <Controller
              control={control}
              name="region"
              render={({ field }) => (
                <ResponsiveSelect
                  title={t("export_screen.region")}
                  placeholder={t("export_screen.all_regions")}
                  options={regionOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              )}
            />
          </FormSection>
        </div>
        <FormSection title={t("export_screen.scope")} hint={t("export_screen.scope_hint")}>
          <Controller
            control={control}
            name="scope"
            render={({ field }) => (
              <Segment
                aria-label={t("export_screen.scope")}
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
        </FormSection>
        <div className="grid gap-4 md:grid-cols-2">
          <FormSection title={t("export_screen.sheets")} hint={t("export_screen.sheets_hint")}>
            <ChoiceList className="rounded-card border border-border px-4">
              <Controller
                control={control}
                name="include_details"
                render={({ field }) => (
                  <ChoiceCheckbox
                    label={t("export_screen.sheet_details")}
                    meta={t("export_screen.sheet_details_hint")}
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
              <Controller
                control={control}
                name="include_summary"
                render={({ field }) => (
                  <ChoiceCheckbox
                    label={t("export_screen.sheet_summary")}
                    meta={t("export_screen.sheet_summary_hint")}
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
            </ChoiceList>
          </FormSection>
          <FormSection title={t("export_screen.photo_links")}>
            <Controller
              control={control}
              name="photo_link_mode"
              render={({ field }) => (
                <ChoiceGroup
                  aria-label={t("export_screen.photo_links")}
                  className="rounded-card border border-border px-4"
                  options={photoModes}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              )}
            />
          </FormSection>
        </div>
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Button type="submit" className="self-start max-sm:w-full" disabled={create.isPending}>
          {t("export_screen.generate")}
        </Button>
      </form>
    </Card>
  );
}
