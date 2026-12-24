import { Banner, Button, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useSkuPricingStatus } from "@/entities/sku-pricing";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { dateTime } from "@/shared/lib/format-values";
import { MetaParts, QueryErrorState } from "@/shared/ui";

/** «Цены и продажи» для всех корзин: загрузка файла, даты обновления и чего не хватает SKU из наборов. */
export function SkuPricingStatusLine() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const status = useSkuPricingStatus();
  let body;
  if (status.isPending) body = <Skeleton className="h-6" />;
  else if (status.error)
    body = <QueryErrorState error={status.error} onRetry={() => void status.refetch()} />;
  else {
    const { data } = status;
    const missing = [
      data.without_price_count > 0
        ? t("sku_pricing.missing_price", { count: data.without_price_count })
        : null,
      data.without_sales_count > 0
        ? t("sku_pricing.missing_sales", { count: data.without_sales_count })
        : null,
    ].filter((part) => part !== null);
    body = (
      <>
        <p className="text-body text-text-secondary">
          <MetaParts
            parts={[
              data.prices_updated_at === null
                ? t("sku_pricing.prices_never")
                : t("sku_pricing.prices_updated", {
                    when: dateTime(data.prices_updated_at, locale),
                  }),
              data.sales_updated_at === null
                ? t("sku_pricing.sales_never")
                : t("sku_pricing.sales_updated", { when: dateTime(data.sales_updated_at, locale) }),
            ]}
          />
        </p>
        {missing.length > 0 ? (
          <Banner variant="warning">
            <MetaParts parts={missing} />
          </Banner>
        ) : null}
      </>
    );
  }
  return (
    <section
      aria-label={t("sku_pricing.title")}
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-body-strong">{t("sku_pricing.title")}</h2>
        <Button variant="secondary" asChild>
          <Link to={ROUTES.settingsSkuPricingImport}>{t("sku_pricing.upload")}</Link>
        </Button>
      </div>
      {body}
    </section>
  );
}
