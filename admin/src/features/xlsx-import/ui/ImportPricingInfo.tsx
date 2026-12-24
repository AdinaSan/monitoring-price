import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { FILE_NAMES, sheetLabel } from "../model/file-names";
import type { PricingImportInfo } from "../model/import-view";

const CODES_SEPARATOR = ", ";

/** «Цены и продажи»: сводка по каждому листу, неизвестные коды списком и что останется без изменений. */
export function ImportPricingInfo({ info }: { info: PricingImportInfo }) {
  const { t } = useTranslation();
  const unknown = [
    { key: "sku_pricing.unknown_stores", codes: info.unknownStores },
    { key: "sku_pricing.unknown_skus", codes: info.unknownSkus },
  ] as const;
  return (
    <section aria-label={t("sku_pricing.sheets_title")} className="flex flex-col gap-3">
      <h3 className="text-body-strong">{t("sku_pricing.sheets_title")}</h3>
      <ul className="grid gap-3 md:grid-cols-2">
        {info.sheets.map((sheet) => (
          <li
            key={sheet.sheet}
            className="flex flex-col gap-1 rounded-card border border-border bg-surface-1 p-4"
          >
            <span className="text-body-strong">{sheetLabel(t, sheet.sheet)}</span>
            <span className="text-body text-text-secondary tnum">
              {t("sku_pricing.sheet_counts", {
                rows: sheet.rows_total,
                created: sheet.create,
                updated: sheet.update,
                unchanged: sheet.unchanged,
              })}
            </span>
          </li>
        ))}
      </ul>
      {unknown.map((item) =>
        item.codes.length > 0 ? (
          <Banner key={item.key} variant="error" title={t(item.key)}>
            <span className="break-words">{item.codes.join(CODES_SEPARATOR)}</span>
          </Banner>
        ) : null,
      )}
      {info.keepsPurchase ? (
        <Banner variant="info">{t("sku_pricing.keeps_purchase", FILE_NAMES)}</Banner>
      ) : null}
      <p className="text-label text-text-secondary">{t("sku_pricing.nothing_deleted")}</p>
    </section>
  );
}
