import {
  appIcons,
  Button,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Icon,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSkus } from "@/entities/catalog";
import type { SkuSet } from "@/shared/api";
import { ListPagination, MetaParts, QueryErrorState, RowsSkeleton } from "@/shared/ui";

const PAGE_SIZE = 20;

/** «Показать товары» набора: только просмотр, меняют набор в справочнике SKU. */
export function SetGoods({ set }: { set: SkuSet }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const skus = useSkus({ set, page, page_size: PAGE_SIZE }, open);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-2">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-0">
          <Icon
            icon={appIcons.chevronDown}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
          {t(open ? "basket_wizard.set_hide" : "basket_wizard.set_show")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3">
        {skus.isPending ? <RowsSkeleton size="row" /> : null}
        {skus.error ? (
          <QueryErrorState error={skus.error} onRetry={() => void skus.refetch()} />
        ) : null}
        {skus.data ? (
          <ul className="divide-y divide-border rounded-card border border-border px-4">
            {skus.data.items.map((sku) => (
              <li key={sku.id} className="flex flex-col py-2">
                <span className="text-body break-words">{sku.name}</span>
                <span className="text-label text-text-secondary">
                  <MetaParts parts={[sku.code, sku.brand]} />
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {skus.data && skus.data.meta.total_pages > 1 ? (
          <ListPagination meta={skus.data.meta} onPage={setPage} />
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
