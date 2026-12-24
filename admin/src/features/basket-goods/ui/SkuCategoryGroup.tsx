import {
  appIcons,
  Checkbox,
  cn,
  Collapsible,
  CollapsibleContent,
  IconButton,
  CollapsibleTrigger,
  Spinner,
  toast,
} from "@pm/ui";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { categoryName, useLoadCategorySkus, useSkus } from "@/entities/catalog";
import { describeError, type Category } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ListPagination, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { addSkus, groupState, toChosen, type ChosenSku } from "../model/goods";
import { SkuRows } from "./SkuRows";

const PAGE_SIZE = 50;

interface SkuCategoryGroupProps {
  category: Category;
  value: readonly ChosenSku[];
  onChange: (value: readonly ChosenSku[]) => void;
}

/** Категория: флажок отмечает её целиком, SKU загружаются при раскрытии. */
export function SkuCategoryGroup({ category, value, onChange }: SkuCategoryGroupProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const skus = useSkus({ category_id: category.id, page, page_size: PAGE_SIZE }, open);
  const loadAll = useLoadCategorySkus();
  const name = categoryName(category, locale);
  const selected = value.filter((sku) => sku.categoryId === category.id).length;

  const toggleAll = async (next: boolean) => {
    if (!next) {
      onChange(value.filter((sku) => sku.categoryId !== category.id));
      return;
    }
    try {
      onChange(addSkus(value, (await loadAll.mutateAsync(category.id)).map(toChosen)));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="border-t border-border first:border-t-0"
    >
      <div className="flex items-center gap-3 bg-surface-2 py-1 pr-1 pl-4">
        <Checkbox
          id={id}
          checked={groupState(selected, category.sku_count)}
          disabled={loadAll.isPending}
          onCheckedChange={(next) => void toggleAll(next === true)}
        />
        <label
          htmlFor={id}
          className="flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-3 text-body-strong"
        >
          <span className="min-w-0 flex-1 break-words">{name}</span>
          {loadAll.isPending ? <Spinner size="sm" /> : null}
          <span className="shrink-0 text-body text-text-secondary tnum">
            {t("basket_wizard.count_of", { selected, total: category.sku_count })}
          </span>
        </label>
        <CollapsibleTrigger asChild>
          <IconButton
            icon={appIcons.chevronDown}
            label={t("basket_wizard.group_toggle", { name })}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="flex flex-col gap-3 pb-3">
        {skus.isPending ? <RowsSkeleton size="row" /> : null}
        {skus.error ? (
          <QueryErrorState error={skus.error} onRetry={() => void skus.refetch()} />
        ) : null}
        {skus.data ? <SkuRows skus={skus.data.items} value={value} onChange={onChange} /> : null}
        {skus.data && skus.data.meta.total_pages > 1 ? (
          <div className="px-4">
            <ListPagination meta={skus.data.meta} onPage={setPage} />
          </div>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
