import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { amount, money } from "@/shared/lib/format-values";
import { MetaParts } from "@/shared/ui";
import type { ImportRowView } from "../model/import-view";

/** Кратко значения строки: у версии корзины — РЦ (было → стало) и объём продаж, у справочника — категория и штрихкод. */
export function ImportRowValues({ row }: { row: ImportRowView }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (row.basket) {
    const { our_price: price, previous, sales_volume: volume } = row.basket;
    return (
      <span className="text-label text-text-secondary tnum">
        {t("baskets.col_price")}: {money(price, locale)}
        {previous
          ? ` (${t("xlsx_import.prev_value", { value: money(previous.our_price, locale) })})`
          : ""}
        {volume !== undefined ? ` · ${t("baskets.col_volume")}: ${amount(volume, locale)}` : ""}
      </span>
    );
  }
  if (row.history) {
    const { our_price: price, prices } = row.history;
    const found = prices.filter((item) => item.price !== null).length;
    return (
      <span className="text-label text-text-secondary tnum">
        {t("baskets.col_price")}: {money(price, locale)} ·{" "}
        {t("xlsx_import.history_prices", { found, total: prices.length })}
      </span>
    );
  }
  if (row.competitor) {
    const { kind, city, address, our_store_code: ourStore } = row.competitor;
    const kindLabel = kind ? t(`locations.kind_${kind}`) : null;
    return (
      <span className="text-label text-text-secondary">
        <MetaParts parts={[kindLabel, city, address, ourStore]} />
      </span>
    );
  }
  if (row.sku) {
    return (
      <span className="text-label text-text-secondary tnum">
        {[row.sku.category_sap_code, row.sku.brand, row.sku.ean].filter(Boolean).join(" · ")}
      </span>
    );
  }
  return null;
}
