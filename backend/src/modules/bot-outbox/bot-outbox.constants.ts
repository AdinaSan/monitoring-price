import { createHash } from 'node:crypto';

/** Символов хеша набора заданий в ключе дедупликации. */
const TASKS_HASH_LENGTH = 16;

/** Сколько записей outbox выгружать в Redis за один тик. */
export const OUTBOX_DRAIN_BATCH_SIZE = 200;

/** Поле `reason` записи dead-letter, когда исчерпаны попытки XADD. */
export const OUTBOX_DEAD_REASON = 'max_attempts';

/** Номер волны для бота: ISO-год и неделя, `2026-W51`. */
export function waveNumberLabel(isoYear: number, week: number): string {
  return `${String(isoYear)}-W${String(week).padStart(2, '0')}`;
}

/**
 * Ключ дедупликации «Новое задание»: одно сообщение на один и тот же набор маркетов. Повтор
 * события не дублирует сообщение, а маркет, добавленный оператору позже (вручную или резервный),
 * приходит отдельным.
 */
export function taskAssignedDedupKey(
  waveId: string,
  userId: string,
  taskIds: readonly string[],
): string {
  const tasks = createHash('sha256')
    .update([...taskIds].sort().join(','))
    .digest('hex')
    .slice(0, TASKS_HASH_LENGTH);
  return `task.assigned:${waveId}:${userId}:${tasks}`;
}
