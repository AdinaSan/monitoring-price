import { z } from 'zod';
import { QueueName, QueueState } from '../queue.constants';

const datetime = () => z.iso.datetime({ offset: true });
const counter = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const QueueJobCountsSchema = z
  .object({
    waiting: counter('Ждут выполнения.', 0),
    active: counter('Выполняются сейчас.', 0),
    delayed: counter('Отложены (следующий тик, повтор после сбоя).', 1),
    completed: counter(
      'Выполнены (хранятся последние `QUEUE_KEEP_COMPLETED`).',
      100,
    ),
    failed: counter(
      'Упали после всех попыток (хранятся последние `QUEUE_KEEP_FAILED`).',
      0,
    ),
    prioritized: counter('Ждут с приоритетом.', 0),
  })
  .meta({ id: 'QueueJobCounts', description: 'Задачи очереди по состояниям.' });

export const FailedJobSchema = z
  .object({
    id: z.string().meta({
      description: 'Id задачи BullMQ (для повтора).',
      example: 'repeat:scheduler-tick:1765065900000',
    }),
    name: z.string().meta({ description: 'Имя задачи.', example: 'tick' }),
    failed_reason: z.string().meta({
      description: 'Текст последней ошибки.',
      example: 'Scheduler tick failed: basket:KVI',
    }),
    attempts_made: z
      .int()
      .min(0)
      .meta({ description: 'Сделано попыток.', example: 5 }),
    created_at: datetime().meta({
      description: 'Когда задача создана.',
      example: '2026-12-07T00:05:00.000+05:00',
    }),
    finished_at: datetime().nullable().meta({
      description: 'Когда упала окончательно.',
      example: '2026-12-07T00:20:30.000+05:00',
    }),
  })
  .meta({ id: 'FailedJob', description: 'Упавшая задача.' });

export const QueueSchedulerSchema = z
  .object({
    id: z
      .string()
      .meta({ description: 'Id расписания.', example: 'scheduler-tick' }),
    every_ms: z
      .int()
      .nullable()
      .meta({ description: 'Период, мс.', example: 300000 }),
    next_at: datetime().nullable().meta({
      description: 'Следующий запуск.',
      example: '2026-12-07T00:10:00.000+05:00',
    }),
  })
  .meta({ id: 'QueueScheduler', description: 'Повторяющаяся задача очереди.' });

export const QueueInfoSchema = z
  .object({
    name: z.enum(QueueName).meta({
      description: '`scheduler` — тик планировщика волн.',
      example: QueueName.Scheduler,
    }),
    counts: QueueJobCountsSchema.nullable().meta({
      description: 'Счётчики; `null` — очереди не запущены.',
    }),
    schedulers: z
      .array(QueueSchedulerSchema)
      .meta({ description: 'Повторяющиеся задачи.' }),
    failed_jobs: z.array(FailedJobSchema).meta({
      description: 'Последние упавшие задачи (до 20), новые первыми.',
    }),
  })
  .meta({ id: 'QueueInfo', description: 'Состояние одной очереди.' });

export const QueuesOverviewSchema = z
  .object({
    state: z.enum(QueueState).meta({
      description:
        '`running` — очереди работают; `redis_unavailable` — Redis недоступен, планировщик ждёт его (проверка каждые `QUEUE_REDIS_RETRY_MS`), тик можно запустить вручную; `disabled` — выключено `QUEUE_ENABLED=false`.',
      example: QueueState.Running,
    }),
    tick_every_ms: z.int().positive().meta({
      description: 'Период тика планировщика (`SCHEDULER_TICK_EVERY_MS`), мс.',
      example: 300000,
    }),
    queues: z.array(QueueInfoSchema).meta({ description: 'Очереди.' }),
  })
  .meta({
    id: 'QueuesOverview',
    description: 'Фоновые задачи: состояние, счётчики, упавшие задачи.',
  });

export type QueuesOverview = z.infer<typeof QueuesOverviewSchema>;
export type QueueInfo = z.infer<typeof QueueInfoSchema>;

export const QueueNameParamSchema = z
  .enum(QueueName)
  .meta({ description: 'Имя очереди.', example: QueueName.Scheduler });
export const JobIdParamSchema = z.string().min(1).max(256).meta({
  description: 'Id задачи BullMQ из `failed_jobs[].id`.',
  example: 'repeat:scheduler-tick:1765065900000',
});
