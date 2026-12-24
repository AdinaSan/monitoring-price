import { ResponsiveDialog, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { placeCity, placeRegion, useStore } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { useLocale } from "@/shared/i18n";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { StoreRoleSection } from "@/features/edit-store-role";
import type { StoreSection } from "../model/dialog-state";
import { BoundBasketList } from "./BoundBasketList";
import { StorePairSection } from "./StorePairSection";

interface StoreSheetProps {
  storeId: string;
  /** У сети разные цены в филиалах: роли нет, каждый маркет проверяется. */
  pricesDiffer: boolean;
  /** Раздел, к которому прокрутить карточку после загрузки. */
  section?: StoreSection;
  onClose: () => void;
}

/** Прокрутка к разделу при появлении: пункт меню «Пара» или «Роль» открывает карточку на нужном месте. */
function scrollIntoView(element: HTMLElement | null): void {
  element?.scrollIntoView({ block: "start" });
}

/** Карточка маркета: адрес, привязанные корзины и пара с нашим магазином. Окно на десктопе, шторка на телефоне. */
export function StoreSheet({ storeId, pricesDiffer, section, onClose }: StoreSheetProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const store = useStore(storeId);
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
        <section aria-label={t("locations.baskets_title")} className="flex flex-col gap-2">
          <h3 className="text-body-strong">{t("locations.baskets_title")}</h3>
          {detail.baskets.length === 0 ? (
            <p className="text-body text-text-secondary">{t("locations.baskets_empty")}</p>
          ) : (
            <BoundBasketList baskets={detail.baskets} />
          )}
        </section>
        <div ref={section === "pair" ? scrollIntoView : undefined}>
          <StorePairSection
            key={`${detail.id}-${detail.our_store?.id ?? "none"}`}
            store={detail}
            canManage={canManage}
          />
        </div>
        <div ref={section === "role" ? scrollIntoView : undefined}>
          {pricesDiffer ? (
            <p className="text-body text-text-secondary">{t("competitors.role_separate")}</p>
          ) : (
            <StoreRoleSection
              key={`${detail.id}-${detail.role}-${detail.reserve_mode ?? "none"}`}
              store={detail}
              canManage={canManage}
            />
          )}
        </div>
      </div>
    );
  }
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={store.data?.name ?? t("locations.store_card")}
      description={
        store.data
          ? `${store.data.chain_name} · ${t(`locations.kind_${store.data.kind}`)}`
          : undefined
      }
      closeLabel={t("header.close")}
      size="lg"
    >
      {body}
    </ResponsiveDialog>
  );
}
