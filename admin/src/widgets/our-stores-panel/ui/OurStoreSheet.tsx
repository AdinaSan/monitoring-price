import { ResponsiveDialog, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { placeCity, placeRegion, useOurStore } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { useLocale } from "@/shared/i18n";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { OurStorePrices } from "./OurStorePrices";

interface OurStoreSheetProps {
  ourStoreId: string;
  onClose: () => void;
}

/** Карточка нашего магазина: адрес, парные маркеты и цены по позициям корзин. */
export function OurStoreSheet({ ourStoreId, onClose }: OurStoreSheetProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const store = useOurStore(ourStoreId);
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
        <OurStorePrices ourStoreId={detail.id} canManage={canManage} />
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
