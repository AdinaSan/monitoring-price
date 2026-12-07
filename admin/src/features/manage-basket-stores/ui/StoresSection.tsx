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
import { useBasketStores, useUnbindStores } from "@/entities/basket";
import { regionName } from "@/entities/region";
import type { Basket, BasketStore, BasketStoresQuery } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, ConfirmAction, ListPagination, ListState, MetaParts } from "@/shared/ui";
import { BindStoresDialog } from "./BindStoresDialog";
import { ANY, ChainRegionSelects } from "./ChainRegionSelects";

const STORES_PAGE_SIZE = 10;

interface StoresSectionProps {
  basket: Basket;
  canEdit: boolean;
}

/** Маркеты корзины: список с фильтрами по сети и региону, привязка (выбором или по сети/региону), отвязка одного и по фильтру. */
export function StoresSection({ basket, canEdit }: StoresSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [chainId, setChainId] = useState(ANY);
  const [regionId, setRegionId] = useState(ANY);
  const [page, setPage] = useState(1);
  const [binding, setBinding] = useState(false);
  const [unbinding, setUnbinding] = useState<BasketStore | "filtered" | null>(null);
  const filtered = chainId !== ANY || regionId !== ANY;
  const query: BasketStoresQuery = {
    page,
    page_size: STORES_PAGE_SIZE,
    ...(chainId === ANY ? {} : { chain_id: chainId }),
    ...(regionId === ANY ? {} : { region_id: regionId }),
  };
  const stores = useBasketStores(basket.id, query);
  const unbind = useUnbindStores(basket.id);
  const reset = () => {
    setChainId(ANY);
    setRegionId(ANY);
    setPage(1);
  };
  const single = typeof unbinding === "object" ? unbinding : null;

  return (
    <Card aria-label={t("baskets.stores_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.stores_title")}</CardTitle>
        {canEdit ? (
          <Button variant="secondary" onClick={() => setBinding(true)}>
            <Icon icon={appIcons.add} />
            {t("baskets.stores_bind")}
          </Button>
        ) : null}
        <CardDescription>{t("baskets.stores_lead")}</CardDescription>
      </CardHeader>
      <ChainRegionSelects
        chainId={chainId}
        regionId={regionId}
        onChain={(next) => {
          setChainId(next);
          setPage(1);
        }}
        onRegion={(next) => {
          setRegionId(next);
          setPage(1);
        }}
      />
      {canEdit && filtered && (stores.data?.meta.total ?? 0) > 0 ? (
        <Button variant="secondary" className="self-start" onClick={() => setUnbinding("filtered")}>
          {t("baskets.unbind_filtered")}
        </Button>
      ) : null}
      <ListState
        isPending={stores.isPending}
        error={stores.error}
        onRetry={() => void stores.refetch()}
        items={stores.data?.items}
        isFiltered={filtered}
        onReset={reset}
        emptyIcon={appIcons.store}
        emptyTitle={t("baskets.stores_empty")}
        emptyText={t("baskets.stores_empty_text")}
        emptyAction={null}
      >
        {(items) => (
          <div aria-busy={stores.isFetching} className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((store) => (
                <li
                  key={store.store_id}
                  className="flex min-h-tap items-center justify-between gap-3 py-2"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-body-strong break-words">{store.name}</span>
                    <span className="flex flex-wrap items-center gap-2 text-label text-text-secondary">
                      <MetaParts
                        parts={[
                          store.chain.name,
                          store.city_name,
                          regionName(store.region, locale),
                        ]}
                      />
                      {store.archived ? <ArchivedTag /> : null}
                      {store.chain.is_competitor ? null : (
                        <StatusTag status="warning">{t("baskets.not_competitor")}</StatusTag>
                      )}
                    </span>
                  </div>
                  {canEdit ? (
                    <IconButton
                      icon={appIcons.delete}
                      label={t("baskets.unbind", { name: store.name })}
                      onClick={() => setUnbinding(store)}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
            {stores.data ? <ListPagination meta={stores.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      <BindStoresDialog basketId={basket.id} open={binding} onOpenChange={setBinding} />
      <ConfirmAction
        open={unbinding !== null}
        onClose={() => setUnbinding(null)}
        title={
          single
            ? t("baskets.unbind_title", { name: single.name })
            : t("baskets.unbind_filtered_title")
        }
        description={
          single
            ? t("baskets.unbind_text")
            : t("baskets.unbind_filtered_text", { count: stores.data?.meta.total ?? 0 })
        }
        confirmLabel={
          single ? t("baskets.unbind", { name: single.name }) : t("baskets.unbind_filtered")
        }
        destructive
        successMessage={(result) =>
          t("baskets.unbound_toast", {
            count:
              typeof result === "object" && result !== null && "affected" in result
                ? Number(result.affected)
                : 0,
          })
        }
        run={() => {
          if (unbinding === null) return Promise.resolve();
          if (single) return unbind.mutateAsync({ store_ids: [single.store_id] });
          return unbind.mutateAsync({
            ...(chainId === ANY ? {} : { chain_id: chainId }),
            ...(regionId === ANY ? {} : { region_id: regionId }),
          });
        }}
      />
    </Card>
  );
}
