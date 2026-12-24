import type { ApproveBlock, ReviewMarketStatus, ReviewRowStatus, SendBlock } from "../types-review";
import type { MockReviewMarket } from "./review-seed";

/** Те же правила, что `market-rules.ts` бэкенда (BE-5.03…5.06), — для мока. */
export type RowBlock =
  "market_sent_to_approval" | "market_approved" | "row_not_marked" | "already_returned";

export type RowCounts = Record<ReviewRowStatus, number>;

export function rowCounts(market: MockReviewMarket): RowCounts {
  const counts: RowCounts = {
    not_marked: 0,
    actual: 0,
    entered: 0,
    attention: 0,
    rework: 0,
    office_checked: 0,
  };
  for (const row of market.rows) counts[row.status] += 1;
  return counts;
}

function marketBlock(market: MockReviewMarket): RowBlock | null {
  if (market.status === "approved") return "market_approved";
  return market.sentAt === null ? null : "market_sent_to_approval";
}

export function acceptBlock(market: MockReviewMarket, status: ReviewRowStatus): RowBlock | null {
  return status === "not_marked" ? "row_not_marked" : marketBlock(market);
}

export function returnBlock(market: MockReviewMarket, status: ReviewRowStatus): RowBlock | null {
  if (status === "not_marked") return "row_not_marked";
  if (status === "rework") return "already_returned";
  return marketBlock(market);
}

export function sendBlock(market: MockReviewMarket): SendBlock | null {
  const counts = rowCounts(market);
  if (market.sentAt !== null) return "already_sent";
  if (market.status !== "collected") return "not_collected";
  // Неотмеченные товары передаче не мешают (Q-68); блок — только если не отмечено ничего.
  if (counts.not_marked > 0 && counts.not_marked === market.rows.length) return "rows_not_marked";
  if (counts.rework > 0) return "rows_in_rework";
  return counts.attention > 0 ? "rows_need_attention" : null;
}

/**
 * Как на сервере: суперадмина (`exempt`) правило четырёх глаз не касается, и готовый маркет он
 * утверждает без отдельной передачи (Q-62).
 */
export function approveBlock(
  market: MockReviewMarket,
  userId: string,
  exempt = false,
): ApproveBlock | null {
  if (market.status === "approved") return "already_approved";
  if (exempt) return market.sentAt !== null || sendBlock(market) === null ? null : "not_sent";
  if (market.sentAt === null) return "not_sent";
  return market.reviewerIds.has(userId) || market.sentBy?.id === userId ? "four_eyes" : null;
}

export function statusAfterReturn(status: ReviewMarketStatus): ReviewMarketStatus {
  return status === "collected" ? "rework" : status;
}

export function statusAfterAccept(market: MockReviewMarket): ReviewMarketStatus {
  return market.status === "rework" && rowCounts(market).rework === 0 ? "collected" : market.status;
}
