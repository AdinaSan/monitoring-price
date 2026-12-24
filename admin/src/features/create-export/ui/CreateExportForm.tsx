import { zodResolver } from "@hookform/resolvers/zod";
import { Card, ResponsiveSelect, toast } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useCreateExport, useExportPreview } from "@/entities/export";
import { regionName, useRegions } from "@/entities/region";
import { describeError, type Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { fileAnswer, pricesAnswer } from "../model/answers";
import {
  ALL_REGIONS,
  EMPTY_EXPORT,
  exportSchema,
  exportToRequest,
  type ExportFormValues,
} from "../model/export-schema";
import { ExportResult } from "./ExportResult";
import { ExportStep } from "./ExportStep";
import { FileFields } from "./FileFields";
import { PricesFields } from "./PricesFields";

type StepId = "wave" | "prices" | "file";

interface CreateExportFormProps {
  waves: readonly Wave[];
  wavesPending: boolean;
  /** Подпись сбора: «KVI · 30 ноя – 2 дек». */
  waveLabel: (wave: Wave) => string;
}

/**
 * Выгрузка в три вопроса: за какой сбор, какие цены, что в файле. На все уже есть ответ, поэтому
 * обычный файл собирается одной кнопкой; раскрыт всегда один вопрос. Готовый файл появится в истории.
 */
export function CreateExportForm({ waves, wavesPending, waveLabel }: CreateExportFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  const create = useCreateExport();
  const schema = useMemo(() => exportSchema(t), [t]);
  const [open, setOpen] = useState<StepId | null>("wave");
  const [rootError, setRootError] = useState<string | null>(null);
  const { control, handleSubmit, setValue } = useForm<ExportFormValues>({
    resolver: zodResolver(schema),
    values: { ...EMPTY_EXPORT, wave_id: waves[0]?.id ?? "" },
    resetOptions: { keepDirtyValues: true },
  });
  const values = useWatch({ control, compute: (current) => current });
  const { data: preview } = useExportPreview({
    wave_id: values.wave_id,
    ...(values.region === ALL_REGIONS ? {} : { region_id: values.region }),
  });

  const wave = waves.find((item) => item.id === values.wave_id);
  const region = regions.data?.find((item) => item.id === values.region);
  const noWaves = !wavesPending && waves.length === 0;
  const step = (id: StepId) => ({
    title: t(`export_screen.step_${id}`),
    open: open === id,
    onToggle: () => setOpen((current) => (current === id ? null : id)),
  });

  const submit = handleSubmit(async (form) => {
    setRootError(null);
    try {
      await create.mutateAsync(exportToRequest(form));
      toast.success(t("export_screen.queued"));
    } catch (error) {
      setRootError(describeError(error, locale));
    }
  });

  return (
    <form
      className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <Card className="py-1 md:py-2">
        <ol>
          <ExportStep
            number={1}
            {...step("wave")}
            answer={wave ? waveLabel(wave) : noWaves ? t("export_screen.no_waves") : "…"}
          >
            <Controller
              control={control}
              name="wave_id"
              render={({ field, fieldState }) => (
                <ResponsiveSelect
                  title={t("export_screen.step_wave")}
                  placeholder={wavesPending ? "…" : t("export_screen.no_waves")}
                  options={waves.map((item) => ({ value: item.id, label: waveLabel(item) }))}
                  value={field.value === "" ? undefined : field.value}
                  onValueChange={field.onChange}
                  invalid={fieldState.invalid}
                  disabled={noWaves}
                />
              )}
            />
          </ExportStep>
          <ExportStep
            number={2}
            {...step("prices")}
            answer={pricesAnswer(values, region ? regionName(region, locale) : null, t)}
          >
            <p className="text-body text-text-secondary">{t("export_screen.scope_hint")}</p>
            <PricesFields control={control} />
          </ExportStep>
          <ExportStep number={3} {...step("file")} answer={fileAnswer(values, t)}>
            <FileFields control={control} linkTtlDays={preview?.temporary_link_ttl_days} />
          </ExportStep>
        </ol>
      </Card>
      <ExportResult
        noWaves={noWaves}
        preview={preview}
        scope={values.scope}
        waveId={values.wave_id}
        pending={create.isPending}
        error={rootError}
        onTakeDraft={() => setValue("scope", "draft", { shouldDirty: true })}
      />
    </form>
  );
}
