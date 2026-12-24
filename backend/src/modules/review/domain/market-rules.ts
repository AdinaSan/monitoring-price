import { MarketStatus, RowStatus } from '../../../common/enums';
import { ApproveBlock, RowReviewBlock, SendBlock } from '../review.enums';

/** Состояние маркета для правил проверки. */
export interface ReviewMarket {
  status: MarketStatus;
  sentToApprovalAt: Date | null;
  sentToApprovalBy: string | null;
}

/** Строки маркета по статусам. */
export type RowCounts = Readonly<Record<RowStatus, number>>;

export const EMPTY_ROW_COUNTS: RowCounts = {
  [RowStatus.NotMarked]: 0,
  [RowStatus.Actual]: 0,
  [RowStatus.Entered]: 0,
  [RowStatus.Attention]: 0,
  [RowStatus.Rework]: 0,
  [RowStatus.OfficeChecked]: 0,
};

/** Можно ли сейчас трогать строки маркета офису (ТЗ §3: только до передачи на утверждение). */
function marketBlock(market: ReviewMarket): RowReviewBlock | null {
  if (market.status === MarketStatus.Approved)
    return RowReviewBlock.MarketApproved;
  if (market.sentToApprovalAt !== null) return RowReviewBlock.MarketSent;
  return null;
}

/** «Принять» (с правкой цены или без): строку, которую оператор отметил. */
export function acceptBlock(
  market: ReviewMarket,
  rowStatus: RowStatus,
): RowReviewBlock | null {
  if (rowStatus === RowStatus.NotMarked) return RowReviewBlock.RowNotMarked;
  return marketBlock(market);
}

/**
 * «Вернуть на доработку»: отмеченную строку, в том числе уже принятую (ТЗ §7, правило 3: цена
 * изменилась — офис возвращает строку оператору).
 */
export function returnBlock(
  market: ReviewMarket,
  rowStatus: RowStatus,
): RowReviewBlock | null {
  if (rowStatus === RowStatus.NotMarked) return RowReviewBlock.RowNotMarked;
  if (rowStatus === RowStatus.Rework) return RowReviewBlock.AlreadyReturned;
  return marketBlock(market);
}

/**
 * Статус маркета после возврата строк: «Собрано» → «На доработке»; в работе оператор и так
 * в маркете — статус не меняется.
 */
export function statusAfterReturn(status: MarketStatus): MarketStatus {
  return status === MarketStatus.Collected ? MarketStatus.Rework : status;
}

/**
 * Статус маркета после принятия строки: офис принял последнюю строку «На доработке» —
 * маркет снова «Собрано» (можно передавать на утверждение без повторного «Завершить»).
 */
export function statusAfterAccept(
  status: MarketStatus,
  counts: RowCounts,
): MarketStatus {
  return status === MarketStatus.Rework && counts[RowStatus.Rework] === 0
    ? MarketStatus.Collected
    : status;
}

/** Сколько строк оператор отметил (любой статус, кроме «Не отмечено»). */
export function markedCount(counts: RowCounts): number {
  return Object.values(RowStatus)
    .filter((status) => status !== RowStatus.NotMarked)
    .reduce((sum, status) => sum + counts[status], 0);
}

/**
 * Передать на утверждение: маркет собран, нет строк на доработке и непринятых «Внимание».
 * Неотмеченные SKU передаче не мешают (решение заказчика 25.12.2026, Q-68): оператор мог
 * завершить маркет, отметив не всё, — собранные цены не должны пропадать. Офис подтверждает это
 * явно (`needsNotMarkedConsent`). Маркет без единой отмеченной строки передать нельзя.
 */
export function sendBlock(
  market: ReviewMarket,
  counts: RowCounts,
): SendBlock | null {
  if (market.sentToApprovalAt !== null) return SendBlock.AlreadySent;
  if (market.status !== MarketStatus.Collected) return SendBlock.NotCollected;
  if (counts[RowStatus.NotMarked] > 0 && markedCount(counts) === 0) {
    return SendBlock.RowsNotMarked;
  }
  if (counts[RowStatus.Rework] > 0) return SendBlock.RowsInRework;
  if (counts[RowStatus.Attention] > 0) return SendBlock.RowsNeedAttention;
  return null;
}

/**
 * Нужно ли явное согласие офиса: в маркете остались неотмеченные SKU, они не войдут в индекс
 * и выгрузку. Без согласия передача и утверждение в один шаг отклоняются (409 `rows_not_marked`).
 */
export function needsNotMarkedConsent(counts: RowCounts): boolean {
  return counts[RowStatus.NotMarked] > 0;
}

/**
 * Утвердить: маркет передан на утверждение, ещё не утверждён, и утверждающий не проверял его строки
 * и не передавал его (принцип четырёх глаз, ТЗ §2). Суперадмина правило не касается: он может
 * утвердить и то, что проверял сам (решение заказчика 24.12.2026, Q-62) — `exempt`.
 */
export function approveBlock(
  market: ReviewMarket,
  approverId: string,
  reviewerIds: ReadonlySet<string>,
  exempt = false,
): ApproveBlock | null {
  if (market.status === MarketStatus.Approved)
    return ApproveBlock.AlreadyApproved;
  if (market.sentToApprovalAt === null) return ApproveBlock.NotSent;
  if (
    !exempt &&
    (reviewerIds.has(approverId) || market.sentToApprovalBy === approverId)
  ) {
    return ApproveBlock.FourEyes;
  }
  return null;
}
