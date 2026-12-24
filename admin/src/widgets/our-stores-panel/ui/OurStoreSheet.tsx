import { ResponsiveDialog, Segment, Skeleton, type SegmentOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { placeCity, placeRegion, useOurStore } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { useLocale } from "@/shared/i18n";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { OurStorePrices } from "./OurStorePrices";
import { SkuStorePrices } from "./SkuStorePrices";

/** Откуда цены: общие для всех корзин («Цены и продажи») или из файла отдельной корзины. */
type PriceSource = "shared" | "basket";

interface OurStoreSheetProps {
  ourStoreId: string;
  onClose: () => void;
}

/** Карточка нашего магазина: адрес, парные маркеты и цены — для всех корзин и из файла корзины. */
export function OurStoreSheet({ ourStoreId, onClose }: OurStoreSheetProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const store = useOurStore(ourStoreId);
  const [source, setSource] = useState<PriceSource>("shared");
  const sources: SegmentOption<PriceSource>[] = [
    { value: "shared", label: t("sku_pricing.shared_title") },
    { value: "basket", label: t("sku_pricing.basket_title") },
  ];
  let body;
  if (store.isPending) body = <Skeleton className="h-40" />;
  else if (store.error)
    body = <QueryErrorState error={store.error} onRetry={() => void store.refetch()} />;
  else {
    const detail = store.data;
    body = (
      <div className="flex flex-col gap-6">
        <p className="text-body text-text-secondary">
          <MetaParts
            parts={[placeRegion(detail, locale), placeCity(detail, locale), detail.address]}
          />
        </p>
        <section aria-label={t("locations.paired_title")} className="flex flex-col gap-2">
          <h3 className="text-body-strong">{t("locations.paired_title")}</h3>
          {detail.paired_stores.length === 0 ? (
            <p className="text-body text-text-secondary">{t("locations.paired_empty")}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-body">
              {detail.paired_stores.map((paired) => (
                <li key={paired.id}>
                  {paired.name} · {t(`locations.kind_${paired.kind}`)}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-label={t("sku_pricing.store_prices")} className="flex flex-col gap-3">
          <h3 className="text-body-strong">{t("sku_pricing.store_prices")}</h3>
          {canManage ? (
            <Segment
              aria-label={t("sku_pricing.store_prices")}
              layout="grid"
              options={sources}
              value={source}
              onValueChange={setSource}
            />
          ) : null}
          {canManage && source === "shared" ? (
            <SkuStorePrices ourStoreId={detail.id} readOnly={detail.archived_at !== null} />
          ) : (
            <OurStorePrices ourStoreId={detail.id} canManage={canManage} />
          )}
        </section>
      </div>
    );
  }
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={store.data ? `${store.data.code} · ${store.data.name}` : t("locations.our_card")}
      closeLabel={t("header.close")}
      size="lg"
    >
      {body}
    </ResponsiveDialog>
  );
}
