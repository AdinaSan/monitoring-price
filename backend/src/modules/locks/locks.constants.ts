import { MarketStatus } from '../../common/enums';

/** Сколько истёкших блокировок снимать за один тик (остальные — в следующем). */
export const LOCK_EXPIRY_BATCH_SIZE = 200;

/** Статусы маркета, в которых его можно взять в работу (`take`). */
export const TAKEABLE_STATUSES: readonly MarketStatus[] = [
  MarketStatus.NotStarted,
  MarketStatus.InProgress,
  MarketStatus.Rework,
];

/**
 * Статусы свободного маркета, которые видны в «Свободных» (`GET /app/tasks`). «На доработке»
 * бывает свободным, когда маркет вернули оператору, а он освободил его или ушёл в архив:
 * без показа здесь его не увидел бы никто.
 */
export const FREE_TASK_STATUSES: readonly MarketStatus[] = [
  MarketStatus.NotStarted,
  MarketStatus.InProgress,
  MarketStatus.Rework,
];
