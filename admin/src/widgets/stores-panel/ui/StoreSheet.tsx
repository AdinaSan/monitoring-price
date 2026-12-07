import { ResponsiveDialog, Skeleton, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useStore } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { StoreRoleSection } from "@/features/edit-store-role";
import { StorePairSection } from "./StorePairSection";

interface StoreSheetProps {
  storeId: string;
  onClose: () => void;
}

/** Карточка маркета: адрес, привязанные корзины и пара с нашим магазином. Окно на десктопе, шторка на телефоне. */
export function StoreSheet({ storeId, onClose }: StoreSheetProps) {
  const { t } = useTranslation();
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
          <MetaParts parts={[detail.region_name_ru, detail.city_name_ru, detail.address]} />
        </p>
        <section aria-label={t("locations.baskets_title")} className="flex flex-col gap-2">
          <h3 className="text-body-strong">{t("locations.baskets_title")}</h3>
          {detail.baskets.length === 0 ? (
            <p className="text-body text-text-secondary">{t("locations.baskets_empty")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {detail.baskets.map((basket) => (
                <StatusTag key={basket.id} status="unchecked" icon={false}>
                  {basket.name}
                </StatusTag>
              ))}
            </div>
          )}
        </section>
        <StorePairSection
          key={`${detail.id}-${detail.our_store?.id ?? "none"}`}
          store={detail}
          canManage={canManage}
        />
        <StoreRoleSection
          key={`${detail.id}-${detail.role}-${detail.reserve_mode ?? "none"}`}
          store={detail}
          canManage={canManage}
        />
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
