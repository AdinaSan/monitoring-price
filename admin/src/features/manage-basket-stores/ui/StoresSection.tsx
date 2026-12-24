import { appIcons, Button, Card, CardDescription, CardHeader, CardTitle, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useBasketStores, useUnbindStores } from "@/entities/basket";
import { useStores } from "@/entities/location";
import type { Basket, BasketStore, BasketStoresQuery } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { ConfirmAction, ListPagination, ListState } from "@/shared/ui";
import { BasketStoreRow } from "./BasketStoreRow";
import { BindStoresDialog } from "./BindStoresDialog";
import { ANY, ChainRegionSelects } from "./ChainRegionSelects";
import { PinOperatorDialog } from "./PinOperatorDialog";

const STORES_PAGE_SIZE = 10;
/** Есть ли в справочнике хоть один действующий маркет: без них привязывать нечего. */
const ANY_STORE_QUERY = { status: "active", page: 1, page_size: 1 } as const;

interface StoresSectionProps {
  basket: Basket;
  canEdit: boolean;
}

/** Маркеты корзины: список с фильтрами по сети и региону, кто собирает каждый, привязка (выбором или по сети/региону), закрепление оператора, отвязка одного и по фильтру. */
export function StoresSection({ basket, canEdit }: StoresSectionProps) {
  const { t } = useTranslation();
  const [chainId, setChainId] = useState(ANY);
  const [regionId, setRegionId] = useState(ANY);
  const [page, setPage] = useState(1);
  const [binding, setBinding] = useState(false);
  const [assigning, setAssigning] = useState<BasketStore | null>(null);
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
  const directory = useStores(ANY_STORE_QUERY);
  const noStoresAtAll = directory.data?.meta.total === 0;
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
        {canEdit && !noStoresAtAll ? (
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
        emptyText={t(noStoresAtAll ? "baskets.stores_none_text" : "baskets.stores_empty_text")}
        emptyAction={
          canEdit && noStoresAtAll ? (
            <Button asChild variant="secondary">
              <Link to={ROUTES.settingsCompetitors}>{t("baskets.stores_none_action")}</Link>
            </Button>
          ) : null
        }
      >
        {(items) => (
          <div aria-busy={stores.isFetching} className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((store) => (
                <BasketStoreRow
                  key={store.store_id}
                  store={store}
                  canEdit={canEdit}
                  onAssign={() => setAssigning(store)}
                  onUnbind={() => setUnbinding(store)}
                />
              ))}
            </ul>
            {stores.data ? <ListPagination meta={stores.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {assigning ? (
        <PinOperatorDialog store={assigning} onClose={() => setAssigning(null)} />
      ) : null}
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
