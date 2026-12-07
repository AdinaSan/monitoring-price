import type { Sku } from "@/shared/api";
import type { SkuAction } from "./SkuRowMenu";

export interface SkuListProps {
  skus: readonly Sku[];
  canManage: boolean;
  onAction: (action: SkuAction, sku: Sku) => void;
}
