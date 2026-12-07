import { useTranslation } from "react-i18next";
import type { ExportJob } from "@/shared/api";
import { dateTime } from "@/shared/lib/format-values";
import { useLocale } from "@/shared/i18n";

/**
 * Пояснение под статусом: что делать при ошибке сборки (технический текст сервера — в подсказке,
 * для поддержки) или когда отозваны ссылки на фото.
 */
export function ExportJobNote({ job }: { job: ExportJob }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (job.status === "failed") {
    return (
      <p className="text-label text-brand-red break-words" title={job.error_message ?? undefined}>
        {t("export_screen.failed_note")}
      </p>
    );
  }
  if (job.links_revoked_at !== null) {
    return (
      <p className="text-label text-text-secondary">
        {t("export_screen.links_revoked", { at: dateTime(job.links_revoked_at, locale) })}
      </p>
    );
  }
  return null;
}
