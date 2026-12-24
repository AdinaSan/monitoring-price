import type { Sku } from "@/shared/api";
import type { SkuAction } from "./SkuRowMenu";

export interface SkuListProps {
  skus: readonly Sku[];
  canManage: boolean;
  onAction: (action: SkuAction, sku: Sku) => void;
}

/** Архивный товар сначала восстанавливают, карточка открывается только у действующего. */
export function canOpenSku(sku: Sku, canManage: boolean): boolean {
  return canManage && sku.archived_at === null;
}
