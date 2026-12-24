import { useTranslation } from "react-i18next";
import type { ExportJob } from "@/shared/api";
import { dateTime } from "@/shared/lib/format-values";
import { useLocale } from "@/shared/i18n";

/**
 * Пояснение под статусом: причина ошибки сборки с сервера и что делать дальше или когда отозваны
 * ссылки на фото.
 */
export function ExportJobNote({ job }: { job: ExportJob }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (job.status === "failed") {
    return (
      <div className="flex max-w-md flex-col gap-1 text-label break-words">
        {job.error_message ? (
          <p className="text-brand-red">
            {t("export_screen.error_reason", { message: job.error_message })}
          </p>
        ) : null}
        <p className="text-text-secondary">{t("export_screen.failed_note")}</p>
      </div>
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
