import { appIcons, Button, Icon, ResponsiveSelect, useIsMobile, type SelectOption } from "@pm/ui";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBaskets, useNextWaves } from "@/entities/basket";
import { useCanManageSettings } from "@/entities/session";
import { BasketDialog } from "@/features/edit-basket";
import type { ArchiveFilter } from "@/shared/api";
import { ListPagination, ListState, SearchField } from "@/shared/ui";
import { useBasketFilters } from "../model/use-basket-filters";
import { BasketCards } from "./BasketCards";
import { BasketTable } from "./BasketTable";

const ARCHIVE_VALUES: readonly ArchiveFilter[] = ["active", "archived", "all"];

/** Корзины (AD-2.03): поиск и архив, таблица или карточки, пагинация, создание корзины (суперадмин). */
export function BasketsList() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const { filters, query, update, reset, setPage, isFiltered } = useBasketFilters();
  const baskets = useBaskets(query);
  const [creating, setCreating] = useState(false);
  const basketIds = useMemo(
    () => (baskets.data?.items ?? []).map((item) => item.id),
    [baskets.data],
  );
  const nextWaves = useNextWaves(basketIds);
  const nextByBasket = useMemo(
    () => new Map((nextWaves.data ?? []).map((item) => [item.basket_id, item])),
    [nextWaves.data],
  );
  const archiveOptions: SelectOption[] = ARCHIVE_VALUES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));
  const addButton = canManage ? (
    <Button onClick={() => setCreating(true)}>
      <Icon icon={appIcons.add} />
      {t("baskets.add")}
    </Button>
  ) : null;
  const List = isMobile ? BasketCards : BasketTable;

  return (
    <section className="flex flex-col gap-4" aria-label={t("sections.settings_baskets")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-prose text-body text-text-secondary">{t("baskets.lead")}</p>
        {addButton}
      </div>
      {canManage ? null : (
        <p className="text-label text-text-secondary">{t("baskets.read_only")}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <SearchField
          value={filters.q}
          onChange={(q) => update({ q })}
          label={t("baskets.search")}
          placeholder={t("baskets.search")}
        />
        <ResponsiveSelect
          title={t("baskets.filter_archive")}
          placeholder={t("settings_common.archive_active")}
          options={archiveOptions}
          value={filters.archive}
          onValueChange={(archive) =>
            update({ archive: ARCHIVE_VALUES.find((item) => item === archive) ?? "active" })
          }
        />
      </div>
      <ListState
        isPending={baskets.isPending}
        error={baskets.error}
        onRetry={() => void baskets.refetch()}
        items={baskets.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyIcon={appIcons.basket}
        emptyTitle={t("baskets.empty_title")}
        emptyText={t("baskets.empty_text")}
        emptyAction={addButton}
      >
        {(items) => (
          <div aria-busy={baskets.isFetching} className="flex flex-col gap-4">
            <List baskets={items} nextWaves={nextByBasket} />
            {baskets.data ? <ListPagination meta={baskets.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      <BasketDialog basket={null} open={creating} onOpenChange={setCreating} />
    </section>
  );
}
