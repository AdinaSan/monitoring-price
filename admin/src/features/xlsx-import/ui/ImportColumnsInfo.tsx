import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { sheetLabel } from "../model/file-names";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { issueText } from "../model/issue-message";
import type { ImportView } from "../model/import-view";

function Group({ title, items }: { title: string; items: readonly string[] }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-body-strong">{title}</h4>
      {items.length === 0 ? (
        <p className="text-label text-text-secondary">{t("xlsx_import.columns_none")}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-label">
          {items.map((item) => (
            <li key={item} className="break-words">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Замечания к файлу, сопоставление колонок (узнаны / игнорируются / нет) и происхождение периода продаж (Q-26). */
export function ImportColumnsInfo({ view }: { view: ImportView }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { columns } = view;
  const period = view.basket?.salesPeriod ?? view.pricing?.salesPeriod;
  const sheets = view.pricing?.sheets ?? [{ sheet: null, columns }];
  const cell = (item: { letter: string; header: string }) => t("xlsx_import.column_item", item);
  return (
    <div className="flex flex-col gap-4">
      {view.fileIssues.length > 0 ? (
        <div className="flex flex-col gap-2" aria-label={t("xlsx_import.file_issues")} role="group">
          {view.fileIssues.map((issue, index) => (
            <Banner
              key={`${issue.code}-${index}`}
              variant={issue.severity === "error" ? "error" : "warning"}
            >
              {issueText(t, issue)}
            </Banner>
          ))}
        </div>
      ) : null}
      {period ? (
        <p className="text-body">
          <span className="text-body-strong">{t("xlsx_import.period_title")}: </span>
          {period.from
            ? `${shortDate(period.from, locale)} — ${shortDate(period.to, locale)}`
            : t("xlsx_import.period_none")}
          {period.source === "form" ? ` · ${t("xlsx_import.period_form")}` : null}
          {period.source === "file_header"
            ? ` · ${t("xlsx_import.period_header", { header: period.header ?? "" })}`
            : null}
        </p>
      ) : null}
      {sheets.map((item) => (
        <div key={item.sheet ?? view.id} className="flex flex-col gap-4">
          <h3 className="text-body-strong">
            {t("xlsx_import.columns_title")}
            {item.sheet === null ? null : ` · ${sheetLabel(t, item.sheet)}`}
          </h3>
          <div className="grid gap-4 md:grid-cols-3">
            <Group title={t("xlsx_import.columns_mapped")} items={item.columns.mapped.map(cell)} />
            <Group
              title={t("xlsx_import.columns_ignored")}
              items={item.columns.ignored.map(cell)}
            />
            <Group title={t("xlsx_import.columns_missing")} items={item.columns.missing} />
          </div>
        </div>
      ))}
    </div>
  );
}
