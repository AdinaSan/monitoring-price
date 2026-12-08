import { Button, ResponsiveSelect } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBaskets, useVersionItems } from "@/entities/basket";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { QueryErrorState, RowsSkeleton, SearchField } from "@/shared/ui";
import { LOOKUP_PAGE_SIZE } from "../../model/options";

const RESULTS_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export interface PickedSku {
  id: string;
  name: string;
}

interface SkuSearchProps {
  onPick: (sku: PickedSku) => void;
  /** Корзина из фильтров виджета — с неё начинаем поиск. */
  basketId?: string;
}

/**
 * Выбор SKU: поиск по составу действующей версии корзины (`GET /admin/baskets/{id}/versions/{versionId}?q=`).
 * Этот список доступен всем офисным ролям, а справочник SKU — только суперадмину; виджеты всё равно
 * строятся по SKU корзин. Открывается прямо в настройках виджета, без второго окна.
 */
export function SkuSearch({ onPick, basketId }: SkuSearchProps) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [chosenBasket, setChosenBasket] = useState<string | null>(basketId ?? null);
  const debounced = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const baskets = useBaskets({ page: 1, page_size: LOOKUP_PAGE_SIZE });
  const withVersion = (baskets.data?.items ?? []).filter(
    (basket) => basket.active_version !== null,
  );
  const basket = withVersion.find((item) => item.id === chosenBasket) ?? withVersion[0] ?? null;
  const items = useVersionItems(basket?.id ?? "", basket?.active_version?.id ?? null, {
    page: 1,
    page_size: RESULTS_PAGE_SIZE,
    ...(debounced === "" ? {} : { q: debounced }),
  });
  const found = items.data?.items ?? [];

  return (
    <div
      role="group"
      aria-label={t("widgets.sku.title")}
      className="flex flex-col gap-3 rounded-card border border-border p-3"
    >
      {baskets.data && withVersion.length === 0 ? (
        <p className="text-body text-text-secondary">{t("widgets.sku.no_baskets")}</p>
      ) : null}
      {withVersion.length > 1 && basket ? (
        <ResponsiveSelect
          title={t("widgets.sku.basket")}
          searchable
          placeholder={t("widgets.sku.basket")}
          options={withVersion.map((item) => ({ value: item.id, label: item.name }))}
          value={basket.id}
          onValueChange={setChosenBasket}
          className="w-full"
        />
      ) : null}
      <SearchField
        value={q}
        onChange={setQ}
        label={t("widgets.sku.search")}
        placeholder={t("widgets.sku.search")}
      />
      {baskets.isPending || (basket && items.isPending) ? <RowsSkeleton rows={3} /> : null}
      {items.error ? (
        <QueryErrorState error={items.error} onRetry={() => void items.refetch()} />
      ) : null}
      {items.data && found.length === 0 ? (
        <p className="text-body text-text-secondary">{t("widgets.sku.none")}</p>
      ) : null}
      <ul className="flex flex-col divide-y divide-border">
        {found.map((item) => (
          <li key={item.id}>
            <Button
              variant="ghost"
              className="min-h-tap w-full justify-between gap-3 text-left"
              onClick={() => onPick({ id: item.sku.id, name: item.sku.name })}
            >
              <span className="min-w-0 truncate">{item.sku.name}</span>
              <span className="shrink-0 text-label text-text-secondary tnum">{item.sku.code}</span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
