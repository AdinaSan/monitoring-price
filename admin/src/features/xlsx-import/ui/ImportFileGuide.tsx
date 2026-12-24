import { Card } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { FILE_NAMES, sheetLabel } from "../model/file-names";
import { MAX_IMPORT_FILE_MB } from "../model/file-check";
import {
  COMPETITOR_PRICE_HEADER,
  GUIDE_HINT_PARAMS,
  templateSheets,
  type ImportType,
} from "../model/template-columns";
import { TemplateButton } from "./TemplateButton";

const LEAD = {
  sku: "xlsx_import.guide_lead_sku",
  basket: "xlsx_import.guide_lead_basket",
  history: "xlsx_import.guide_lead_history",
  competitor: "xlsx_import.guide_lead_competitor",
  pricing: "sku_pricing.guide_lead",
} as const satisfies Record<ImportType, string>;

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
        {t(LEAD[type], { price: COMPETITOR_PRICE_HEADER, ...FILE_NAMES })}
      </p>
      {templateSheets(type).map(({ sheet, columns }) => (
        <div key={sheet ?? type} className="flex flex-col gap-2">
          {sheet === null ? null : <h3 className="text-body-strong">{sheetLabel(t, sheet)}</h3>}
          <ul
            className="flex flex-col gap-1 text-body"
            aria-label={sheet === null ? t("xlsx_import.guide_columns") : sheetLabel(t, sheet)}
          >
            {columns.map((column) => (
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
        </div>
      ))}
      <p className="text-label text-text-secondary">
        {t("xlsx_import.guide_rules", { mb: MAX_IMPORT_FILE_MB })}
      </p>
      <TemplateButton type={type} />
    </Card>
  );
}
