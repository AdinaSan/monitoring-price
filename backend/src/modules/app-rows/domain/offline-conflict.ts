import { MarketStatus, RowStatus } from '../../../common/enums';

/** Почему ввод из офлайн-очереди не применён (BE-4.06; ТЗ §11 «приоритет у офиса»). */
export enum SyncConflictReason {
  /** Строку принял офис («Проверено офисом»). */
  OfficeChecked = 'office_checked',
  /** Строку уже изменили после того, как телефон её прочитал (версия не совпала). */
  RowChanged = 'row_changed',
  /** Блокировка истекла, и маркет взял другой оператор. */
  TaskTaken = 'task_taken',
  /** Маркет уже принят офисом или закрыт по сроку волны. */
  TaskClosed = 'task_closed',
}

/** Статусы маркета, в которые офлайн-ввод после истечения блокировки не пишется. */
const CLOSED_MARKET_STATUSES: ReadonlySet<MarketStatus> = new Set([
  MarketStatus.Approved,
  MarketStatus.NotCollected,
]);

export interface LateEntryFacts {
  marketStatus: MarketStatus;
  rowStatus: RowStatus;
  rowVersion: number;
  /** Версия строки, которую видел телефон. */
  sentVersion: number;
  /** Кто держит маркет сейчас; null — свободен. */
  holderId: string | null;
  operatorId: string;
}

/**
 * Можно ли применить ввод, пришедший после истечения моей блокировки.
 * null — можно (маркет свободен или снова мой, строку никто не трогал); иначе — причина конфликта.
 */
export function lateEntryConflict(
  facts: LateEntryFacts,
): SyncConflictReason | null {
  if (CLOSED_MARKET_STATUSES.has(facts.marketStatus)) {
    return SyncConflictReason.TaskClosed;
  }
  if (facts.rowStatus === RowStatus.OfficeChecked) {
    return SyncConflictReason.OfficeChecked;
  }
  if (facts.holderId !== null && facts.holderId !== facts.operatorId) {
    return SyncConflictReason.TaskTaken;
  }
  if (facts.rowVersion !== facts.sentVersion) {
    return SyncConflictReason.RowChanged;
  }
  return null;
}

/**
 * Когда строка внесена на телефоне: время из очереди, но не позже, чем сейчас
 * (часы телефона могут спешить).
 */
export function offlineEnteredAt(savedAt: Date, now: Date): Date {
  return savedAt.getTime() > now.getTime() ? now : savedAt;
}
