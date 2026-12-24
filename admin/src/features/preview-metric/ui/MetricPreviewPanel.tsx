import { Banner, Button, ResponsiveSelect, Skeleton, Switch } from "@pm/ui";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePreviewMetric, usePreviewWaves } from "@/entities/metric";
import { describeError, type MetricFormat, type MetricLevel } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { QueryErrorState } from "@/shared/ui";
import { usePreviewLookups } from "../model/use-preview-lookups";
import { PreviewRows } from "./PreviewRows";

interface MetricPreviewPanelProps {
  formula: string;
  level: MetricLevel;
  format: MetricFormat;
  decimals: number;
  /** Формула прошла проверку — иначе предпросмотр не запускаем. */
  formulaValid: boolean;
}

/**
 * Предпросмотр формулы (в том числе несохранённой) на данных выбранной волны: значения по разрезам уровня метрики
 * в формате метрики. Запускается кнопкой; смена формулы или уровня сбрасывает прежний результат.
 */
export function MetricPreviewPanel({
  formula,
  level,
  format,
  decimals,
  formulaValid,
}: MetricPreviewPanelProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const waves = usePreviewWaves();
  const preview = usePreviewMetric();
  const [picked, setPicked] = useState<string | null>(null);
  const [official, setOfficial] = useState(false);
  const lookups = usePreviewLookups(preview.data?.items);
  const { reset } = preview;
  useEffect(() => reset(), [formula, level, reset]);

  const items = waves.data?.items ?? [];
  const labels = collectionLabels(items, locale);
  const waveId = picked ?? items[0]?.id ?? null;
  const options = items.map((wave) => ({
    value: wave.id,
    label: labels.get(wave.id) ?? "",
    meta: String(wave.iso_year),
  }));

  const run = () => {
    if (waveId === null) return;
    preview.mutate({ wave_id: waveId, formula, level, official });
  };

  return (
    <section className="flex flex-col gap-3" aria-label={t("metrics.preview_title")}>
      <div>
        <h3 className="text-body-strong">{t("metrics.preview_title")}</h3>
        <p className="text-label text-text-secondary">{t("metrics.preview_lead")}</p>
      </div>
      {waves.isPending ? <Skeleton className="h-12" /> : null}
      {waves.error ? (
        <QueryErrorState error={waves.error} onRetry={() => void waves.refetch()} />
      ) : null}
      {waves.data && items.length === 0 ? (
        <Banner variant="info">{t("metrics.preview_no_waves")}</Banner>
      ) : null}
      {items.length > 0 ? (
        <>
          <ResponsiveSelect
            title={t("metrics.preview_wave")}
            placeholder={t("metrics.preview_wave")}
            options={options}
            value={waveId ?? undefined}
            onValueChange={setPicked}
          />
          <label className="flex min-h-tap items-center justify-between gap-3 text-body">
            <span>
              {t("metrics.preview_official")}
              <span className="block text-label text-text-secondary">
                {t("metrics.preview_official_hint")}
              </span>
            </span>
            <Switch checked={official} onCheckedChange={setOfficial} />
          </label>
          <Button
            variant="secondary"
            loading={preview.isPending}
            disabled={!formulaValid}
            onClick={run}
          >
            {t("metrics.preview_run")}
          </Button>
        </>
      ) : null}
      {formulaValid ? null : (
        <p className="text-label text-text-secondary">{t("metrics.preview_needs_valid")}</p>
      )}
      {preview.error ? (
        <Banner variant="error">{describeError(preview.error, locale)}</Banner>
      ) : null}
      {preview.data ? (
        preview.data.items.length === 0 ? (
          <Banner variant="info">{t("metrics.preview_empty")}</Banner>
        ) : (
          <PreviewRows
            items={preview.data.items}
            format={format}
            decimals={decimals}
            lookups={lookups}
          />
        )
      ) : null}
    </section>
  );
}
