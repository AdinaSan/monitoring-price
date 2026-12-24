import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { useSkusByIds } from "@/entities/catalog";
import { SkuDialog } from "@/features/edit-sku";
import { SKU_PARAM } from "@/shared/config/routes";

/** Карточка SKU по ссылке с другого экрана (`?sku=<id>`); закрытие убирает параметр из адреса. */
export function LinkedSkuDialog() {
  const [params, setParams] = useSearchParams();
  const skuId = params.get(SKU_PARAM);
  const [sku] = useSkusByIds(useMemo(() => (skuId === null ? [] : [skuId]), [skuId]));
  if (!sku) return null;
  return (
    <SkuDialog
      key={sku.id}
      sku={sku}
      open
      onOpenChange={(open) => {
        if (open) return;
        setParams(
          (previous) => {
            const next = new URLSearchParams(previous);
            next.delete(SKU_PARAM);
            return next;
          },
          { replace: true },
        );
      }}
    />
  );
}
