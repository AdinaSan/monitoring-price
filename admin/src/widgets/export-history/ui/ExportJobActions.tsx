import { appIcons, Button, Icon, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { hasLiveLinks, useDownloadExport, useRetryExport } from "@/entities/export";
import { describeError, type ExportJob } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface ExportJobActionsProps {
  job: ExportJob;
  /** Открыть подтверждение отзыва временных ссылок на фото. */
  onRevoke: (job: ExportJob) => void;
}

/** Действия строки истории: «Скачать» готовый файл, «Повторить» упавшую сборку, «Отозвать ссылки». */
export function ExportJobActions({ job, onRevoke }: ExportJobActionsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const download = useDownloadExport();
  const retry = useRetryExport();
  const fail = (error: unknown) => toast.error(describeError(error, locale));

  return (
    <div className="flex flex-wrap items-center gap-2 md:justify-end">
      {job.status === "completed" ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={download.isPending}
          onClick={() => download.mutate(job.id, { onError: fail })}
        >
          <Icon icon={appIcons.download} size="sm" />
          {t("export_screen.download")}
        </Button>
      ) : null}
      {job.status === "failed" ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={retry.isPending}
          onClick={() => retry.mutate(job.id, { onError: fail })}
        >
          <Icon icon={appIcons.refresh} size="sm" />
          {t("export_screen.retry")}
        </Button>
      ) : null}
      {hasLiveLinks(job) ? (
        <Button variant="link" size="sm" onClick={() => onRevoke(job)}>
          {t("export_screen.revoke_links")}
        </Button>
      ) : null}
    </div>
  );
}
