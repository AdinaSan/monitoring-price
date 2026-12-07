/** Очереди BullMQ. Новая очередь (уведомления бота, экспорт) — новое значение здесь. */
export enum QueueName {
  /** Тик планировщика: волны по расписанию и закрытие по сроку (BE-2.07, BE-2.14). */
  Scheduler = 'scheduler',
}

/** Имена задач очереди планировщика. */
export enum SchedulerJobName {
  Tick = 'tick',
}

/** Id повторяющегося расписания (BullMQ job scheduler) тика — один на очередь. */
export const SCHEDULER_TICK_ID = 'scheduler-tick';

/** Состояние фоновых задач в процессе. */
export enum QueueState {
  /** Выключено настройкой `QUEUE_ENABLED=false`. */
  Disabled = 'disabled',
  /** Redis недоступен: планировщик не запущен, повторная проверка по `QUEUE_REDIS_RETRY_MS`. */
  RedisUnavailable = 'redis_unavailable',
  /** Очереди и воркеры работают. */
  Running = 'running',
}

/** Сколько последних упавших задач показывать в `GET /admin/queues`. */
export const FAILED_JOBS_SHOWN = 20;

/** Повтор задачи с экспоненциальной задержкой: 30 с, 60 с, 120 с… */
export const BACKOFF_TYPE = 'exponential';

/** Задача планировщика выполняется по одной: тики не накладываются. */
export const SCHEDULER_CONCURRENCY = 1;
