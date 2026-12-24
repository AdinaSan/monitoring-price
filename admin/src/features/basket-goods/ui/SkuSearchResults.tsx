import { Checkbox } from "@pm/ui";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { categoryName, useSkus } from "@/entities/catalog";
import type { Category } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ListPagination, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { addSkus, groupState, removeSkus, toChosen, type ChosenSku } from "../model/goods";
import { groupByCategory, type SkuGroup } from "../model/group-by-category";
import { SkuRows } from "./SkuRows";

const PAGE_SIZE = 50;

interface SelectionProps {
  categories: readonly Category[];
  value: readonly ChosenSku[];
  onChange: (value: readonly ChosenSku[]) => void;
}

/** Найденные SKU одной категории: флажок группы отмечает только найденное. */
function FoundGroup({ group, categories, value, onChange }: SelectionProps & { group: SkuGroup }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const id = useId();
  const chosen = new Set(value.map((sku) => sku.id));
  const selected = group.skus.filter((sku) => chosen.has(sku.id)).length;
  const category = categories.find((item) => item.id === group.category?.id);
  const name = category ? categoryName(category, locale) : group.category?.name_ru;
  return (
    <div className="border-t border-border first:border-t-0">
      <div className="flex items-center gap-3 bg-surface-2 px-4 py-1">
        <Checkbox
          id={id}
          checked={groupState(selected, group.skus.length)}
          onCheckedChange={(next) =>
            onChange(
              next === true
                ? addSkus(value, group.skus.map(toChosen))
                : removeSkus(
                    value,
                    group.skus.map((sku) => sku.id),
                  ),
            )
          }
        />
        <label
          htmlFor={id}
          className="flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-3 text-body-strong"
        >
          <span className="min-w-0 flex-1 break-words">
            {name ?? t("basket_wizard.category_none")}
          </span>
          <span className="shrink-0 text-body text-text-secondary tnum">
            {t("basket_wizard.count_of", { selected, total: group.skus.length })}
          </span>
        </label>
      </div>
      <SkuRows skus={group.skus} value={value} onChange={onChange} />
    </div>
  );
}

/** Поиск по справочнику на сервере: найденное сгруппировано по категориям, постранично. */
export function SkuSearchResults({ query, ...selection }: SelectionProps & { query: string }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const skus = useSkus({ q: query, page, page_size: PAGE_SIZE });
  if (skus.isPending) return <RowsSkeleton size="row" />;
  if (skus.error) return <QueryErrorState error={skus.error} onRetry={() => void skus.refetch()} />;
  if (skus.data.items.length === 0) {
    return (
      <p className="p-6 text-center text-body text-text-secondary">{t("basket_wizard.sku_none")}</p>
    );
  }
  return (
    <div aria-busy={skus.isFetching} className="flex flex-col">
      {groupByCategory(skus.data.items).map((group) => (
        <FoundGroup key={group.category?.id ?? "none"} group={group} {...selection} />
      ))}
      {skus.data.meta.total_pages > 1 ? (
        <div className="border-t border-border p-4">
          <ListPagination meta={skus.data.meta} onPage={setPage} />
        </div>
      ) : null}
    </div>
  );
}
