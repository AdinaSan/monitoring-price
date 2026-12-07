import { MarketStatus } from '../../../common/enums';

/** Почему маркет в «Требуют внимания» (BE-5.09, Q-08). */
export enum MarketAttentionKind {
  /** Срок волны прошёл, а маркет не утверждён (Q-08: предупреждение на дашборде). */
  Overdue = 'overdue',
  /** Срок прошёл, маркет никто не взял — «Не собрано» (Q-08). */
  NotCollected = 'not_collected',
  /** Есть строки, возвращённые оператору. */
  Rework = 'rework',
  /** «В работе», но маркет никто не держит: начат и брошен (освобождён или истёк). */
  Stuck = 'stuck',
}

/** Порядок в списке: сначала просроченное. */
const PRIORITY: readonly MarketAttentionKind[] = [
  MarketAttentionKind.Overdue,
  MarketAttentionKind.NotCollected,
  MarketAttentionKind.Rework,
  MarketAttentionKind.Stuck,
];

export interface MarketState {
  status: MarketStatus;
  waveEndsAt: Date;
  hasActiveLock: boolean;
}

/** Причины внимания к маркету; пустой список — с маркетом всё в порядке. */
export function marketAttention(
  market: MarketState,
  now: Date,
): MarketAttentionKind[] {
  const kinds: MarketAttentionKind[] = [];
  const pastDeadline = market.waveEndsAt.getTime() <= now.getTime();
  if (market.status === MarketStatus.NotCollected) {
    kinds.push(MarketAttentionKind.NotCollected);
  } else if (pastDeadline && market.status !== MarketStatus.Approved) {
    kinds.push(MarketAttentionKind.Overdue);
  }
  if (market.status === MarketStatus.Rework) {
    kinds.push(MarketAttentionKind.Rework);
  }
  if (market.status === MarketStatus.InProgress && !market.hasActiveLock) {
    kinds.push(MarketAttentionKind.Stuck);
  }
  return kinds;
}

/** Ранг маркета для сортировки: по самой срочной причине. */
export function attentionRank(kinds: readonly MarketAttentionKind[]): number {
  const ranks = kinds.map((kind) => PRIORITY.indexOf(kind));
  return ranks.length === 0 ? PRIORITY.length : Math.min(...ranks);
}

/** Сколько маркетов по каждой причине. */
export function countByKind(
  markets: readonly { kinds: readonly MarketAttentionKind[] }[],
): Record<MarketAttentionKind, number> {
  const counts: Record<MarketAttentionKind, number> = {
    [MarketAttentionKind.Overdue]: 0,
    [MarketAttentionKind.NotCollected]: 0,
    [MarketAttentionKind.Rework]: 0,
    [MarketAttentionKind.Stuck]: 0,
  };
  for (const market of markets) {
    for (const kind of market.kinds) counts[kind] += 1;
  }
  return counts;
}
