import { hasPermission } from "./permissions";
import { useSession } from "./session-context";

/** Право `purchase_price.view`: закупочная цена и объём продаж видны только с ним (в ответе API без права этих полей нет). */
export function useCanViewPurchase(): boolean {
  return hasPermission(useSession(), "purchase_price.view");
}
