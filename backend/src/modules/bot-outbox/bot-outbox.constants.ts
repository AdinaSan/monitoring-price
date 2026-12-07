/** Сколько записей outbox выгружать в Redis за один тик. */
export const OUTBOX_DRAIN_BATCH_SIZE = 200;

/** Поле `reason` записи dead-letter, когда исчерпаны попытки XADD. */
export const OUTBOX_DEAD_REASON = 'max_attempts';

/** Номер волны для бота: ISO-год и неделя, `2026-W51`. */
export function waveNumberLabel(isoYear: number, week: number): string {
  return `${String(isoYear)}-W${String(week).padStart(2, '0')}`;
}

/** Ключ дедупликации «Новое задание»: одно сообщение на оператора на волну. */
export function taskAssignedDedupKey(waveId: string, userId: string): string {
  return `task.assigned:${waveId}:${userId}`;
}
