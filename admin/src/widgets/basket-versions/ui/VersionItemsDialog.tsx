import {
  ResponsiveDialog,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useVersionItems } from "@/entities/basket";
import { useCanViewPurchase } from "@/entities/session";
import type { BasketVersionItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { amount, EMPTY_VALUE, money, shortDate } from "@/shared/lib/format-values";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { ListPagination, ListState, SearchField } from "@/shared/ui";

const ITEMS_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

interface VersionItemsDialogProps {
  basketId: string;
  versionId: string | null;
  versionNumber: number;
  onClose: () => void;
}

function Commercial({ item }: { item: BasketVersionItem }) {
  const { locale } = useLocale();
  return (
    <>
      {amount(item.sales_volume, locale)} / {money(item.purchase_price ?? null, locale)}
    </>
  );
}

/** Состав версии: поиск по коду и названию, таблица (карточки на телефоне), закупка и объём — только с `purchase_price.view`. */
export function VersionItemsDialog({
  basketId,
  versionId,
  versionNumber,
  onClose,
}: VersionItemsDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const canViewPurchase = useCanViewPurchase();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const items = useVersionItems(basketId, versionId, {
    page,
    page_size: ITEMS_PAGE_SIZE,
    ...(debounced === "" ? {} : { q: debounced }),
  });
  const showCommercial =
    canViewPurchase && items.data?.items.some((item) => item.sales_volume !== undefined);

  return (
    <ResponsiveDialog
      open={versionId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="lg"
      title={t("baskets.items_title", { version: versionNumber })}
      closeLabel={t("header.close")}
    >
      <div className="flex flex-col gap-3">
        <SearchField
          value={q}
          onChange={(next) => {
            setQ(next);
            setPage(1);
          }}
          label={t("baskets.items_search")}
          placeholder={t("baskets.items_search")}
        />
        <ListState
          isPending={items.isPending}
          error={items.error}
          onRetry={() => void items.refetch()}
          items={items.data?.items}
          isFiltered={debounced !== ""}
          onReset={() => setQ("")}
          emptyTitle={t("baskets.items_empty")}
          emptyText={t("baskets.versions_empty_text")}
          emptyAction={null}
        >
          {(rows) => (
            <div aria-busy={items.isFetching} className="flex flex-col gap-3">
              {isMobile ? (
                <ul className="flex flex-col gap-2">
                  {rows.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 rounded-card border border-border p-3"
                    >
                      <span className="text-body-strong break-words">{item.sku.name}</span>
                      <span className="text-label text-text-secondary tnum">
                        {item.sku.code} · {t("baskets.col_price")}: {money(item.our_price, locale)}
                        {item.our_promo_until
                          ? ` · ${t("baskets.col_promo_until")} ${shortDate(item.our_promo_until, locale)}`
                          : ""}
                      </span>
                      {showCommercial ? (
                        <span className="text-label text-text-secondary tnum">
                          {t("baskets.col_volume")} / {t("baskets.col_purchase")}:{" "}
                          <Commercial item={item} />
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <TableCard className="relative">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("baskets.col_sku")}</TableHead>
                        <TableHead numeric>{t("baskets.col_price")}</TableHead>
                        <TableHead numeric>{t("baskets.col_regular")}</TableHead>
                        <TableHead>{t("baskets.col_promo_until")}</TableHead>
                        {showCommercial ? (
                          <TableHead numeric>{t("baskets.col_volume")}</TableHead>
                        ) : null}
                        {showCommercial ? (
                          <TableHead numeric>{t("baskets.col_purchase")}</TableHead>
                        ) : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <span className="text-body-strong break-words">{item.sku.name}</span>
                            <span className="block text-label text-text-secondary tnum">
                              {item.sku.code}
                            </span>
                          </TableCell>
                          <TableCell numeric>{money(item.our_price, locale)}</TableCell>
                          <TableCell numeric>{money(item.our_regular_price, locale)}</TableCell>
                          <TableCell>
                            {item.our_promo_until
                              ? shortDate(item.our_promo_until, locale)
                              : EMPTY_VALUE}
                          </TableCell>
                          {showCommercial ? (
                            <TableCell numeric>{amount(item.sales_volume, locale)}</TableCell>
                          ) : null}
                          {showCommercial ? (
                            <TableCell numeric>
                              {money(item.purchase_price ?? null, locale)}
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableCard>
              )}
              {items.data ? <ListPagination meta={items.data.meta} onPage={setPage} /> : null}
            </div>
          )}
        </ListState>
      </div>
    </ResponsiveDialog>
  );
}
