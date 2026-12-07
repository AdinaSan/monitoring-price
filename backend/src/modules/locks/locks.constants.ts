import { MarketStatus } from '../../common/enums';

/** Сколько истёкших блокировок снимать за один тик (остальные — в следующем). */
export const LOCK_EXPIRY_BATCH_SIZE = 200;

/** Статусы маркета, в которых его можно взять в работу (`take`). */
export const TAKEABLE_STATUSES: readonly MarketStatus[] = [
  MarketStatus.NotStarted,
  MarketStatus.InProgress,
  MarketStatus.Rework,
];

/** Статусы свободного маркета, которые видны в «Свободных» (`GET /app/tasks`). */
export const FREE_TASK_STATUSES: readonly MarketStatus[] = [
  MarketStatus.NotStarted,
  MarketStatus.InProgress,
];
