import type { BasketIndexes } from "@/shared/api";

type Approvals = Pick<BasketIndexes, "official" | "items" | "awaiting_approval">;

/** Официального PI корзины за неделю нет, потому что ни один маркет её сбора ещё не утверждён. */
export function isAwaitingApproval(data: Approvals | undefined, basketId: string | null): boolean {
  if (!data?.official) return false;
  const ofBasket = (item: { basket_id: string }) => item.basket_id === basketId;
  return !data.items.some(ofBasket) && data.awaiting_approval.some(ofBasket);
}
