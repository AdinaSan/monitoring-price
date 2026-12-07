import {
  appIcons,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
  IconButton,
  StatusTag,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBasketRegionStores, useRemoveRegionStore } from "@/entities/basket";
import { regionName, useRegions } from "@/entities/region";
import type { Basket, BasketRegionStore, Region } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ConfirmAction, ListState, MetaParts } from "@/shared/ui";
import { RegionPricesDialog } from "./RegionPricesDialog";
import { RegionStoreDialog } from "./RegionStoreDialog";

interface RegionStoresSectionProps {
  basket: Basket;
  canEdit: boolean;
}

/**
 * Опорные магазины Korzinka по регионам: с их ценой сравниваются маркеты региона без парного зонального магазина;
 * где магазин не задан, берётся РЦ из версии корзины. Цены региона загружаются файлом.
 */
export function RegionStoresSection({ basket, canEdit }: RegionStoresSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  const anchors = useBasketRegionStores(basket.id);
  const remove = useRemoveRegionStore(basket.id);
  const [editing, setEditing] = useState<Region | null>(null);
  const [removing, setRemoving] = useState<Region | null>(null);
  const [uploading, setUploading] = useState(false);
  const anchorOf = (region: Region): BasketRegionStore | undefined =>
    anchors.data?.find((item) => item.region_id === region.id);
  const failed = regions.error ?? anchors.error;

  return (
    <Card aria-label={t("region_stores.title")}>
      <CardHeader>
        <CardTitle>{t("region_stores.title")}</CardTitle>
        {canEdit && basket.active_version ? (
          <Button variant="secondary" onClick={() => setUploading(true)}>
            <Icon icon={appIcons.upload} />
            {t("region_prices.open")}
          </Button>
        ) : null}
        <CardDescription>{t("region_stores.lead")}</CardDescription>
      </CardHeader>
      <ListState
        isPending={regions.isPending || anchors.isPending}
        error={failed}
        onRetry={() => {
          void regions.refetch();
          void anchors.refetch();
        }}
        items={regions.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyIcon={appIcons.store}
        emptyTitle={t("region_stores.empty")}
        emptyText={t("region_stores.empty_text")}
        emptyAction={null}
      >
        {(items) => (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((region) => {
              const anchor = anchorOf(region);
              return (
                <li
                  key={region.id}
                  className="flex min-h-tap flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-body-strong break-words">
                      {regionName(region, locale)}
                    </span>
                    {anchor ? (
                      <span className="text-label break-words text-text-secondary">
                        <MetaParts parts={[anchor.our_store.code, anchor.our_store.name]} />
                      </span>
                    ) : (
                      <span>
                        <StatusTag status="unchecked" icon={false}>
                          {t("region_stores.none")}
                        </StatusTag>
                      </span>
                    )}
                  </div>
                  {canEdit ? (
                    <div className="flex items-center gap-1">
                      <Button variant="secondary" onClick={() => setEditing(region)}>
                        {anchor ? t("region_stores.change") : t("region_stores.set")}
                      </Button>
                      {anchor ? (
                        <IconButton
                          icon={appIcons.delete}
                          label={t("region_stores.remove", { region: regionName(region, locale) })}
                          onClick={() => setRemoving(region)}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ListState>
      {editing ? (
        <RegionStoreDialog
          basketId={basket.id}
          regionId={editing.id}
          regionName={regionName(editing, locale)}
          currentId={anchorOf(editing)?.our_store.id ?? null}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {uploading ? (
        <RegionPricesDialog
          basketId={basket.id}
          anchors={anchors.data ?? []}
          onClose={() => setUploading(false)}
        />
      ) : null}
      <ConfirmAction
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("region_stores.remove_title", {
          region: removing ? regionName(removing, locale) : "",
        })}
        description={t("region_stores.remove_text")}
        confirmLabel={t("region_stores.remove_action")}
        destructive
        successMessage={t("region_stores.removed")}
        run={() => (removing ? remove.mutateAsync(removing.id) : Promise.resolve())}
      />
    </Card>
  );
}
