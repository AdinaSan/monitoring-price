import { Banner, Button, Checkbox, ResponsiveDialog, Segment, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBindStores } from "@/entities/basket";
import { placeCity, useStores } from "@/entities/location";
import { describeError, type BasketStoreSelection } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { ListPagination, MetaParts, QueryErrorState, RowsSkeleton, SearchField } from "@/shared/ui";
import { ANY, ChainRegionSelects } from "./ChainRegionSelects";

type Mode = "pick" | "group";
const PICK_PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 250;

interface BindStoresDialogProps {
  basketId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Привязка маркетов: выбором из списка (с поиском и фильтрами) или всем маркетам сети и/или региона. */
export function BindStoresDialog({ basketId, open, onOpenChange }: BindStoresDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const bind = useBindStores(basketId);
  const [mode, setMode] = useState<Mode>("pick");
  const [q, setQ] = useState("");
  const [chainId, setChainId] = useState(ANY);
  const [regionId, setRegionId] = useState(ANY);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const debounced = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const stores = useStores({
    status: "active",
    page,
    page_size: PICK_PAGE_SIZE,
    ...(debounced === "" ? {} : { q: debounced }),
    ...(chainId === ANY ? {} : { chain_id: chainId }),
    ...(regionId === ANY ? {} : { region_id: regionId }),
  });

  const selection: BasketStoreSelection =
    mode === "pick"
      ? { store_ids: [...selected] }
      : {
          ...(chainId === ANY ? {} : { chain_id: chainId }),
          ...(regionId === ANY ? {} : { region_id: regionId }),
        };
  const ready = mode === "pick" ? selected.length > 0 : chainId !== ANY || regionId !== ANY;
  const toggle = (id: string, checked: boolean) =>
    setSelected((previous) =>
      checked ? [...previous, id] : previous.filter((item) => item !== id),
    );
  const setFilter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const submit = async () => {
    try {
      const result = await bind.mutateAsync(selection);
      toast.success(
        t("baskets.bound_toast", { count: result.affected, total: result.stores_count }),
      );
      setSelected([]);
      onOpenChange(false);
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={t("baskets.bind_title")}
      closeLabel={t("header.close")}
      footer={
        <>
          <Button disabled={!ready} loading={bind.isPending} onClick={() => void submit()}>
            {t("baskets.bind_submit")}
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Segment
          aria-label={t("baskets.bind_mode")}
          layout="block"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "pick", label: t("baskets.bind_pick") },
            { value: "group", label: t("baskets.bind_group") },
          ]}
        />
        {mode === "pick" ? (
          <SearchField
            value={q}
            onChange={(next) => setFilter(() => setQ(next))}
            label={t("baskets.bind_search")}
            placeholder={t("baskets.bind_search")}
          />
        ) : (
          <Banner variant="info">{t("baskets.bind_group_hint")}</Banner>
        )}
        <ChainRegionSelects
          chainId={chainId}
          regionId={regionId}
          onChain={(next) => setFilter(() => setChainId(next))}
          onRegion={(next) => setFilter(() => setRegionId(next))}
        />
        {mode === "pick" ? (
          <div className="flex flex-col gap-3">
            {stores.isPending ? <RowsSkeleton rows={3} /> : null}
            {stores.error ? (
              <QueryErrorState error={stores.error} onRetry={() => void stores.refetch()} />
            ) : null}
            <ul className="flex flex-col divide-y divide-border">
              {(stores.data?.items ?? []).map((store) => (
                <li key={store.id}>
                  <label className="flex min-h-tap items-center gap-3 py-2">
                    <Checkbox
                      checked={selected.includes(store.id)}
                      onCheckedChange={(checked) => toggle(store.id, checked === true)}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body-strong break-words">{store.name}</span>
                      <span className="text-label text-text-secondary">
                        <MetaParts parts={[store.chain_name, placeCity(store, locale)]} />
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {stores.data ? <ListPagination meta={stores.data.meta} onPage={setPage} /> : null}
            <p className="text-label text-text-secondary" aria-live="polite">
              {t("baskets.bind_selected", { count: selected.length })}
            </p>
          </div>
        ) : null}
      </div>
    </ResponsiveDialog>
  );
}
