import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCanViewPurchase } from "@/entities/session";
import { useSkuSales } from "@/entities/sku-pricing";
import { useLocale } from "@/shared/i18n";
import { amount, dateTime, money, shortDate } from "@/shared/lib/format-values";
import { QueryErrorState } from "@/shared/ui";

const VOLUME_DIGITS = 3;

/** Продажи и закуп SKU из файла «Цены и продажи» — только чтение, с датой обновления. */
export function SkuSalesInfo({ skuId }: { skuId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canViewPurchase = useCanViewPurchase();
  const sales = useSkuSales(skuId);
  if (!canViewPurchase) return null;
  let body;
  if (sales.isPending) body = <Skeleton className="h-16" />;
  else if (sales.error)
    body = <QueryErrorState error={sales.error} onRetry={() => void sales.refetch()} />;
  else if (sales.data.updated_at === null)
    body = <p className="text-body text-text-secondary">{t("sku_pricing.sales_none")}</p>;
  else {
    const { data } = sales;
    body = (
      <>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
          <dt className="text-text-secondary">{t("sku_pricing.sales_volume")}</dt>
          <dd className="tnum">{amount(data.sales_volume, locale, VOLUME_DIGITS)}</dd>
          <dt className="text-text-secondary">{t("sku_pricing.sales_period")}</dt>
          <dd>
            {data.period_from === null
              ? t("sku_pricing.period_none")
              : t("sku_pricing.period_value", {
                  from: shortDate(data.period_from, locale),
                  to: shortDate(data.period_to, locale),
                })}
          </dd>
          <dt className="text-text-secondary">{t("sku_pricing.purchase_price")}</dt>
          <dd className="tnum">{money(data.purchase_price ?? null, locale)}</dd>
        </dl>
        <p className="text-label text-text-secondary">
          {t("sku_pricing.updated_at", { when: dateTime(data.updated_at, locale) })}
        </p>
      </>
    );
  }
  return (
    <section
      aria-label={t("sku_pricing.sales_title")}
      className="flex flex-col gap-2 rounded-card bg-surface-2 p-4"
    >
      <h3 className="text-body-strong">{t("sku_pricing.sales_title")}</h3>
      {body}
    </section>
  );
}
