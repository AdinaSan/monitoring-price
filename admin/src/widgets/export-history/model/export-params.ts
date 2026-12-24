import type { TFunction } from "i18next";
import type { ExportJob } from "@/shared/api";

export interface ParamsContext {
  t: TFunction;
  /** Подпись волны по id; волна не найдена — пустая строка. */
  waveLabel: (waveId: string) => string;
  /** Корзина сбора: ссылка на её страницу; сбор не найден — `null`. */
  basketOf: (waveId: string) => { id: string; name: string } | null;
  /** Название региона по id. */
  regionLabel: (regionId: string) => string;
}

/** Параметры выгрузки одной строкой: «KVI · неделя 51 · г. Ташкент · черновик · детали, сводка». */
export function exportParams(
  job: ExportJob,
  { t, waveLabel, regionLabel }: Omit<ParamsContext, "basketOf">,
): string {
  const regions =
    job.region_ids === null
      ? t("export_screen.all_regions")
      : job.region_ids.map(regionLabel).join(", ");
  const sheets = [
    job.include_details ? t("export_screen.sheet_details") : null,
    job.include_summary ? t("export_screen.sheet_summary") : null,
  ].filter((sheet) => sheet !== null);
  return [
    waveLabel(job.wave_id),
    regions,
    t(`export_screen.scope_${job.is_draft ? "draft" : "approved"}`),
    ...sheets,
    job.photo_link_mode === "temporary" ? t("export_screen.photo_temporary") : null,
  ]
    .filter((part) => part !== null && part !== "")
    .join(" · ");
}
