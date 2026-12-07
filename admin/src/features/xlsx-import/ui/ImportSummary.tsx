import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { dateTime, fileSizeParts, amount } from "@/shared/lib/format-values";
import type { ImportView } from "../model/import-view";

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "error" | "warning";
}) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-surface-2 p-3">
      <span className="text-label text-text-secondary">{label}</span>
      <span
        className={tone === "error" && value > 0 ? "text-kpi tnum text-brand-red" : "text-kpi tnum"}
      >
        {value}
      </span>
    </div>
  );
}

/** Сводка проверки: файл, счётчики, баннер «файл с ошибками не применяется» или «можно применить». */
export function ImportSummary({ view }: { view: ImportView }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { counts } = view;
  const size = fileSizeParts(view.fileSize);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-body-strong break-words">
          {t("xlsx_import.file_line", {
            name: view.fileName,
            sheet: view.sheetName,
            size: t(`xlsx_import.size_${size.unit}`, { value: amount(size.value, locale, 1) }),
          })}
        </p>
        <p className="text-label text-text-secondary">
          {t("xlsx_import.expires", { when: dateTime(view.expiresAt, locale) })}
        </p>
      </div>
      {counts.errors_total > 0 ? (
        <Banner
          variant="error"
          title={t("xlsx_import.errors_banner_title", { count: counts.errors_total })}
        >
          {t("xlsx_import.errors_banner_text")}
        </Banner>
      ) : (
        <Banner variant="info">{t("xlsx_import.ready_banner")}</Banner>
      )}
      {counts.warnings_total > 0 ? (
        <Banner variant="warning">
          {t("xlsx_import.warnings_banner", { count: counts.warnings_total })}
        </Banner>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label={t("xlsx_import.count_rows")} value={counts.rows_total} />
        <Stat label={t("xlsx_import.count_errors")} value={counts.errors_total} tone="error" />
        <Stat label={t("xlsx_import.count_warnings")} value={counts.warnings_total} />
        <Stat label={t("xlsx_import.count_create")} value={counts.create} />
        <Stat label={t("xlsx_import.count_update")} value={counts.update} />
        <Stat label={t("xlsx_import.count_unchanged")} value={counts.unchanged} />
      </div>
    </div>
  );
}
