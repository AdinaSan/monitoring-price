import { Card } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { MAX_IMPORT_FILE_MB } from "../model/file-check";
import {
  COMPETITOR_PRICE_HEADER,
  GUIDE_HINT_PARAMS,
  templateColumns,
  type ImportType,
} from "../model/template-columns";
import { TemplateButton } from "./TemplateButton";

/**
 * «Какой файл нужен» над зоной загрузки: что за файл, колонки (обязательные — со «*»)
 * и «Скачать шаблон» — xlsx с теми же колонками, примером и инструкцией.
 */
export function ImportFileGuide({ type }: { type: ImportType }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className="gap-3" data-testid="import-file-guide">
      <h2 id={titleId} className="text-body-strong">
        {t("xlsx_import.guide_title")}
      </h2>
      <p className="text-body text-text-secondary">
        {t(`xlsx_import.guide_lead_${type}`, { price: COMPETITOR_PRICE_HEADER })}
      </p>
      <ul className="flex flex-col gap-1 text-body" aria-label={t("xlsx_import.guide_columns")}>
        {templateColumns(type).map((column) => (
          <li key={column.id} className="break-words">
            <span className="text-body-strong">
              {t("xlsx_import.guide_header", { header: column.header })}
            </span>
            {column.required ? (
              <>
                <span aria-hidden="true">*</span>
                <span className="sr-only">{t("xlsx_import.guide_required_sr")}</span>
              </>
            ) : null}
            {t("xlsx_import.guide_hint", { hint: t(column.hint, GUIDE_HINT_PARAMS) })}
          </li>
        ))}
      </ul>
      <p className="text-label text-text-secondary">
        {t("xlsx_import.guide_rules", { mb: MAX_IMPORT_FILE_MB })}
      </p>
      <TemplateButton type={type} />
    </Card>
  );
}
