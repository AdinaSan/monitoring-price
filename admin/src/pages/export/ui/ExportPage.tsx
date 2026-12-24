import { useTranslation } from "react-i18next";
import { regionName, useRegions } from "@/entities/region";
import { useReviewWaves } from "@/entities/review";
import { CreateExportForm } from "@/features/create-export";
import type { Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { PageTitle, QueryErrorState } from "@/shared/ui";
import { ExportHistory } from "@/widgets/export-history";

/**
 * «Экспорт» (AD-5.08, макет Export): форма выгрузки xlsx по волне и история выгрузок
 * со скачиванием, повтором упавших и отзывом временных ссылок на фото.
 */
export function ExportPage() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const waves = useReviewWaves();
  const regions = useRegions();
  const waveList = waves.data?.items ?? [];
  const labels = collectionLabels(waveList, locale);
  const label = (wave: Wave) => labels.get(wave.id) ?? "";
  const waveLabel = (waveId: string) => {
    const wave = waveList.find((item) => item.id === waveId);
    return wave ? label(wave) : "";
  };
  const basketOf = (waveId: string) => waveList.find((item) => item.id === waveId)?.basket ?? null;
  const regionLabel = (regionId: string) => {
    const region = regions.data?.find((item) => item.id === regionId);
    return region ? regionName(region, locale) : "";
  };

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageTitle>{t("common.export")}</PageTitle>
      {waves.error ? (
        <QueryErrorState error={waves.error} onRetry={() => void waves.refetch()} />
      ) : null}
      <CreateExportForm waves={waveList} wavesPending={waves.isPending} waveLabel={label} />
      <ExportHistory waveLabel={waveLabel} basketOf={basketOf} regionLabel={regionLabel} />
    </div>
  );
}
