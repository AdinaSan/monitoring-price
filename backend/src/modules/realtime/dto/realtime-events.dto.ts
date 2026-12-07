import { z } from 'zod';
import {
  LockReleaseReason,
  MarketStatus,
  RowStatus,
} from '../../../common/enums';
import { RealtimeEventName } from '../realtime.constants';

const TASK_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b10';
const WAVE_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b01';
const ROW_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c20';

const taskId = () =>
  z.uuid().meta({
    description: 'Id задания (маркет × корзина в волне).',
    example: TASK_ID,
  });
const waveId = () =>
  z.uuid().meta({ description: 'Id волны.', example: WAVE_ID });

export const RowChangedDataSchema = z
  .object({
    task_id: taskId(),
    row_id: z.uuid().meta({ description: 'Id строки.', example: ROW_ID }),
    status: z.enum(RowStatus).meta({
      description: 'Новый статус строки.',
      example: RowStatus.OfficeChecked,
    }),
    version: z.int().positive().meta({
      description:
        'Версия строки после изменения (оптимистическая блокировка).',
      example: 4,
    }),
  })
  .meta({
    id: 'SseRowChanged',
    description:
      '`event: row.changed` — строка изменилась (оператор внёс цену, «Актуально», офис принял или вернул). Оператору — по своим заданиям, офису — по своим регионам.',
  });

export const TaskChangedDataSchema = z
  .object({
    task_id: taskId(),
    wave_id: waveId(),
    status: z.enum(MarketStatus).meta({
      description: 'Статус маркета после изменения.',
      example: MarketStatus.InProgress,
    }),
  })
  .meta({
    id: 'SseTaskChanged',
    description:
      '`event: task.changed` — изменился статус маркета или его назначение (взят, освобождён, закрытие волны). Кому — как `row.changed`.',
  });

export const TaskLockedDataSchema = z
  .object({
    task_id: taskId(),
    wave_id: waveId(),
    expires_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда маркет освободится сам без активности.',
      example: '2026-12-14T12:40:00.000Z',
    }),
    locked_by_name: z.string().nullable().meta({
      description: 'Кто взял: имя и инициал («Шахзод Р.»), без контактов.',
      example: 'Шахзод Р.',
    }),
  })
  .meta({
    id: 'SseTaskLocked',
    description:
      '`event: task.locked` — оператор взял маркет. Офису — по региону; операторам — назначенному и держателю, по свободному маркету — всем операторам региона.',
  });

export const TaskReleasedDataSchema = z
  .object({
    task_id: taskId(),
    wave_id: waveId(),
    reason: z.enum(LockReleaseReason).meta({
      description:
        'Почему снята блокировка: `released` — освободил оператор, `expired` — без активности, `unlocked_by_office` — снял офис, `operator_disabled` — оператор отвязан, `wave_closed` — волна закрыта, `finished` — сбор завершён.',
      example: LockReleaseReason.Expired,
    }),
  })
  .meta({
    id: 'SseTaskReleased',
    description:
      '`event: task.released` — блокировка снята. Кому — как `task.locked`; держатель получает событие о своей блокировке всегда.',
  });

const eventOf = <T extends z.ZodType>(name: RealtimeEventName, data: T) =>
  z.object({
    event: z.literal(name).meta({ description: 'Поле `event:` SSE.' }),
    data: data.meta({ description: 'Поле `data:` SSE (JSON).' }),
  });

/** Описание потока для Swagger: одно сообщение SSE — одно из событий. */
export const RealtimeEventSchema = z
  .discriminatedUnion('event', [
    eventOf(RealtimeEventName.RowChanged, RowChangedDataSchema),
    eventOf(RealtimeEventName.TaskChanged, TaskChangedDataSchema),
    eventOf(RealtimeEventName.TaskLocked, TaskLockedDataSchema),
    eventOf(RealtimeEventName.TaskReleased, TaskReleasedDataSchema),
  ])
  .meta({
    id: 'SseEvent',
    description:
      'Сообщение потока `text/event-stream`: `event: <имя>\\ndata: <JSON>\\n\\n`. Между событиями — комментарий `: ping` каждые 25 с (`SSE_PING_INTERVAL_MS`).',
  });

export type RowChangedData = z.infer<typeof RowChangedDataSchema>;
export type TaskChangedData = z.infer<typeof TaskChangedDataSchema>;
export type TaskLockedData = z.infer<typeof TaskLockedDataSchema>;
export type TaskReleasedData = z.infer<typeof TaskReleasedDataSchema>;
