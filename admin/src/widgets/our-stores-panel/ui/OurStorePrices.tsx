import {
  Banner,
  Button,
  ResponsiveSelect,
  Segment,
  toast,
  type SegmentOption,
  type SelectOption,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useOurStorePriceGaps,
  useOurStorePrices,
  useRemoveOurStorePrice,
  useSaveOurStorePrices,
} from "@/entities/location";
import { describeError, type OurStorePrice, type OurStorePriceGap } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { ConfirmAction, ListPagination, ListState, SearchField } from "@/shared/ui";
import {
  editOf,
  hasPrice,
  PRICES_BATCH_MAX,
  validatePriceEdits,
  type PriceEdits,
  type PriceRowErrors,
} from "../model/price-edits";
import { PriceRow } from "./PriceRow";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 300;
const ALL = "all";
/** Вкладки: позиции с ценой магазина и позиции без цены (их можно создать). */
const PRICED = "priced";
const MISSING = "missing";

interface OurStorePricesProps {
  ourStoreId: string;
  canManage: boolean;
}

/**
 * Цены нашего магазина по позициям корзин (по ним считается PI базара через парный магазин, ТЗ §6).
 * Правки копятся по страницам и уходят одним запросом `PUT` (до 500 позиций); проверка `regular_price ≥ price` до отправки.
 */
export function OurStorePrices({ ourStoreId, canManage }: OurStorePricesProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [q, setQ] = useState("");
  const [basketId, setBasketId] = useState(ALL);
  const [tab, setTab] = useState(PRICED);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const missing = tab === MISSING;
  const query = {
    page,
    page_size: PAGE_SIZE,
    ...(basketId === ALL ? {} : { basket_id: basketId }),
    ...(debouncedQ === "" ? {} : { q: debouncedQ }),
  };
  const withPrice = useOurStorePrices(ourStoreId, query, !missing);
  const withoutPrice = useOurStorePriceGaps(ourStoreId, query, missing);
  const prices = missing ? withoutPrice : withPrice;
  const tabs: SegmentOption[] = [
    { value: PRICED, label: t("locations.prices_tab_priced") },
    { value: MISSING, label: t("locations.prices_tab_missing") },
  ];
  const save = useSaveOurStorePrices(ourStoreId);
  const remove = useRemoveOurStorePrice(ourStoreId);
  const [edits, setEdits] = useState<PriceEdits>({});
  const [errors, setErrors] = useState<Record<string, PriceRowErrors>>({});
  const [rootError, setRootError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<OurStorePrice | null>(null);

  const rows = prices.data?.items;
  const baskets = useMemo<SelectOption[]>(() => {
    const seen = new Map<string, string>();
    for (const row of rows ?? []) seen.set(row.basket_id, row.basket_name);
    return [
      { value: ALL, label: t("locations.all_baskets") },
      ...[...seen].map(([value, label]) => ({ value, label })),
    ];
  }, [rows, t]);
  const dirtyCount = Object.keys(edits).length;

  const change = (row: OurStorePriceGap, patch: Partial<{ price: string; regular: string }>) => {
    setEdits((previous) => ({
      ...previous,
      [row.basket_item_id]: { ...(previous[row.basket_item_id] ?? editOf(row)), ...patch },
    }));
    setErrors((previous) =>
      Object.fromEntries(Object.entries(previous).filter(([id]) => id !== row.basket_item_id)),
    );
  };

  const submit = async () => {
    setRootError(null);
    const result = validatePriceEdits(edits, t);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;
    if (result.items.length > PRICES_BATCH_MAX) {
      setRootError(t("locations.err_batch_max", { max: PRICES_BATCH_MAX }));
      return;
    }
    try {
      await save.mutateAsync(result.items);
      setEdits({});
      toast.success(t("locations.prices_saved", { count: result.items.length }));
    } catch (error) {
      setRootError(describeError(error, locale));
    }
  };

  return (
    <section aria-label={t("locations.prices_title")} className="flex flex-col gap-3">
      <h3 className="text-body-strong">{t("locations.prices_title")}</h3>
      <p className="text-label text-text-secondary">{t("locations.prices_hint")}</p>
      <Segment
        aria-label={t("locations.prices_tabs")}
        options={tabs}
        value={tab}
        onValueChange={(next) => {
          setTab(next === MISSING ? MISSING : PRICED);
          setPage(1);
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <SearchField
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          label={t("locations.prices_search")}
          placeholder={t("locations.prices_search")}
        />
        <ResponsiveSelect
          title={t("locations.f_basket")}
          searchable
          placeholder={t("locations.all_baskets")}
          options={baskets}
          value={basketId}
          onValueChange={(v) => {
            setBasketId(v);
            setPage(1);
          }}
        />
      </div>
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <ListState
        isPending={prices.isPending}
        error={prices.error}
        onRetry={() => void prices.refetch()}
        items={rows}
        isFiltered={q !== "" || basketId !== ALL}
        onReset={() => {
          setQ("");
          setBasketId(ALL);
          setPage(1);
        }}
        emptyTitle={t(
          missing ? "locations.prices_missing_empty_title" : "locations.prices_empty_title",
        )}
        emptyText={t(
          missing ? "locations.prices_missing_empty_text" : "locations.prices_empty_text",
        )}
        emptyAction={null}
      >
        {(items) => (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {items.map((row) => (
                <PriceRow
                  key={row.basket_item_id}
                  row={row}
                  edit={edits[row.basket_item_id] ?? editOf(row)}
                  dirty={row.basket_item_id in edits}
                  errors={errors[row.basket_item_id]}
                  canManage={canManage}
                  onChange={(patch) => change(row, patch)}
                  onRemove={hasPrice(row) ? () => setRemoving(row) : undefined}
                />
              ))}
            </ul>
            {prices.data ? <ListPagination meta={prices.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      {canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={dirtyCount === 0}
            loading={save.isPending}
            onClick={() => void submit()}
          >
            {t("locations.prices_save", { count: dirtyCount })}
          </Button>
          <Button
            variant="secondary"
            disabled={dirtyCount === 0 || save.isPending}
            onClick={() => {
              setEdits({});
              setErrors({});
            }}
          >
            {t("locations.prices_discard")}
          </Button>
        </div>
      ) : null}
      <ConfirmAction
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("locations.price_remove_title", { name: removing?.sku_name ?? "" })}
        description={t("locations.price_remove_text")}
        confirmLabel={t("locations.price_remove")}
        destructive
        successMessage={t("locations.price_removed")}
        run={() => (removing ? remove.mutateAsync(removing.basket_item_id) : Promise.resolve())}
      />
    </section>
  );
}
