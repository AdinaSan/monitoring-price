import { ResponsiveSelect, Segment, type SegmentOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ANY_SET, parseSetFilter, setFilterOptions } from "@/entities/catalog";
import { useRemoveSkuStorePrice, useSkuStorePrices } from "@/entities/sku-pricing";
import { SEARCH_MAX_LENGTH, type SkuStorePrice, type SkuStorePricesQuery } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { ConfirmAction, ListPagination, ListState, SearchField } from "@/shared/ui";
import { SkuPriceDialog } from "./SkuPriceDialog";
import { SkuStorePriceRow } from "./SkuStorePriceRow";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
type Tab = "priced" | "missing";
interface Active {
  kind: "edit" | "remove";
  row: SkuStorePrice;
}

interface SkuStorePricesProps {
  ourStoreId: string;
  /** Магазин в архиве: цены видны, но не правятся. */
  readOnly: boolean;
}

/** Цены магазина для всех корзин (файл «Цены и продажи»): с ценой и без цены, поиск, набор, правка одной цены. */
export function SkuStorePrices({ ourStoreId, readOnly }: SkuStorePricesProps) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [set, setSet] = useState(parseSetFilter(ANY_SET));
  const [tab, setTab] = useState<Tab>("priced");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState<Active | null>(null);
  const debouncedQ = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const query: SkuStorePricesQuery = {
    page,
    page_size: PAGE_SIZE,
    has_price: tab === "priced" ? "true" : "false",
    ...(set === ANY_SET ? {} : { set }),
    ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
  };
  const prices = useSkuStorePrices(ourStoreId, query);
  const remove = useRemoveSkuStorePrice(ourStoreId);
  const close = () => setActive(null);
  const tabs: SegmentOption<Tab>[] = [
    { value: "priced", label: t("locations.prices_tab_priced") },
    { value: "missing", label: t("locations.prices_tab_missing") },
  ];

  return (
    <section aria-label={t("sku_pricing.shared_title")} className="flex flex-col gap-3">
      <p className="text-label text-text-secondary">{t("sku_pricing.shared_hint")}</p>
      <Segment
        aria-label={t("sku_pricing.shared_tabs")}
        options={tabs}
        value={tab}
        onValueChange={(next) => {
          setTab(next);
          setPage(1);
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <SearchField
          value={q}
          onChange={(next) => {
            setQ(next);
            setPage(1);
          }}
          label={t("locations.prices_search")}
          placeholder={t("locations.prices_search")}
        />
        <ResponsiveSelect
          title={t("sku_sets.label")}
          placeholder={t("sku_sets.any")}
          options={setFilterOptions(t)}
          value={set}
          onValueChange={(next) => {
            setSet(parseSetFilter(next));
            setPage(1);
          }}
        />
      </div>
      <ListState
        isPending={prices.isPending}
        error={prices.error}
        onRetry={() => void prices.refetch()}
        items={prices.data?.items}
        isFiltered={q !== "" || set !== ANY_SET}
        onReset={() => {
          setQ("");
          setSet(ANY_SET);
          setPage(1);
        }}
        emptyTitle={t(
          tab === "priced" ? "sku_pricing.shared_empty_title" : "sku_pricing.missing_empty_title",
        )}
        emptyText={t(
          tab === "priced" ? "sku_pricing.shared_empty_text" : "sku_pricing.missing_empty_text",
        )}
        emptyAction={null}
      >
        {(items) => (
          <div aria-busy={prices.isFetching} className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {items.map((row) => (
                <SkuStorePriceRow
                  key={row.sku_id}
                  row={row}
                  readOnly={readOnly}
                  onEdit={() => setActive({ kind: "edit", row })}
                  onRemove={() => setActive({ kind: "remove", row })}
                />
              ))}
            </ul>
            {prices.data ? <ListPagination meta={prices.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {active?.kind === "edit" ? (
        <SkuPriceDialog ourStoreId={ourStoreId} row={active.row} onClose={close} />
      ) : null}
      <ConfirmAction
        open={active?.kind === "remove"}
        onClose={close}
        title={t("locations.price_remove_title", { name: active?.row.sku_name ?? "" })}
        description={t("sku_pricing.remove_text")}
        confirmLabel={t("locations.price_remove")}
        destructive
        successMessage={t("locations.price_removed")}
        run={() => (active ? remove.mutateAsync(active.row.sku_id) : Promise.resolve())}
      />
    </section>
  );
}
