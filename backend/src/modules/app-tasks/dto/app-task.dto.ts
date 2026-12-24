import { z } from 'zod';
import { ChainKind, MarketStatus } from '../../../common/enums';
import { AppTaskAction, AppTaskAssignment } from '../app-tasks.enums';
import { APP_TASK_EXAMPLE } from './app-task.examples';

const datetime = () => z.iso.datetime({ offset: true });
const counter = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const AppTaskProgressSchema = z
  .object({
    done: counter('Отмечено строк (статус не `not_marked`).', 64),
    total: counter('Всего строк (SKU) в задании.', 120),
    attention: counter('Строк «Внимание» (есть предупреждение).', 3),
    rework: counter('Строк «На доработке» (вернул офис).', 0),
  })
  .meta({ description: 'Прогресс сбора по строкам задания.' });

export const AppTaskLockSchema = z
  .object({
    is_mine: z.boolean().meta({
      description: '`true` — маркет взят мной; `false` — другим оператором.',
      example: true,
    }),
    locked_by_name: z.string().nullable().meta({
      description:
        'Кто взял: имя и инициал фамилии («Шахзод Р.»), без контактов; `null` для своей блокировки.',
      example: null,
    }),
    locked_at: datetime().meta({
      description: 'Когда взят.',
      example: '2026-12-14T09:10:00.000Z',
    }),
    expires_at: datetime().meta({
      description:
        'Когда освободится сам без активности (последняя активность + `lock_duration_minutes`).',
      example: '2026-12-14T12:40:00.000Z',
    }),
    last_activity_at: datetime().meta({
      description: 'Последняя активность (взятие, запись строки).',
      example: '2026-12-14T09:40:00.000Z',
    }),
  })
  .meta({ description: 'Блокировка маркета.' });

export const AppTaskSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id задания (маркет × корзина в волне).',
      example: APP_TASK_EXAMPLE.id,
    }),
    wave: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id волны.', example: APP_TASK_EXAMPLE.waveId }),
        number: z.string().meta({
          description: 'Номер волны: ISO-год и неделя старта.',
          example: '2026-W51',
        }),
        starts_at: datetime().meta({
          description: 'Старт волны.',
          example: '2026-12-13T19:00:00.000Z',
        }),
        ends_at: datetime().meta({
          description: 'Срок сбора: после него маркет взять нельзя.',
          example: '2026-12-16T19:00:00.000Z',
        }),
      })
      .meta({ description: 'Волна.' }),
    basket: z
      .object({
        id: z.uuid().meta({
          description: 'Id корзины.',
          example: APP_TASK_EXAMPLE.basketId,
        }),
        code: z.string().meta({ description: 'Код корзины.', example: 'KVI' }),
        name: z
          .string()
          .meta({ description: 'Название корзины.', example: 'KVI' }),
      })
      .meta({ description: 'Корзина.' }),
    store: z
      .object({
        id: z.uuid().meta({
          description: 'Id маркета.',
          example: APP_TASK_EXAMPLE.storeId,
        }),
        name: z
          .string()
          .meta({ description: 'Маркет.', example: 'Makro — Ташкент' }),
        chain_name: z.string().meta({ description: 'Сеть.', example: 'Makro' }),
        kind: z.enum(ChainKind).meta({
          description:
            '`chain` — сеть, `bazaar` — базар (можно указать диапазон цен).',
          example: ChainKind.Chain,
        }),
        address: z
          .string()
          .nullable()
          .meta({ description: 'Адрес; `null` — не указан.', example: null }),
      })
      .meta({ description: 'Маркет.' }),
    status: z.enum(MarketStatus).meta({
      description:
        'Статус маркета в волне: `not_started`, `in_progress`, `collected`, `rework`, `approved`, `not_collected`.',
      example: MarketStatus.InProgress,
    }),
    progress: AppTaskProgressSchema,
    lock: AppTaskLockSchema.nullable().meta({
      description:
        'Активная блокировка; `null` — маркет никем не взят (истёкшая блокировка считается снятой).',
    }),
    assignment: z.enum(AppTaskAssignment).meta({
      description:
        '`permanent` — постоянно закреплён за мной; `one_time` — назначен на эту волну; `free` — свободный маркет (в т.ч. взятый мной в режиме свободного выбора).',
      example: AppTaskAssignment.Permanent,
    }),
    action: z.enum(AppTaskAction).meta({
      description:
        'Кнопка на карточке (макет Tasks): `busy` — взят другим (StateBusy), `fix` — на доработке, `continue` — продолжить (мой или уже начат), `start` — начать, `open` — только просмотр (собран, утверждён, не собран).',
      example: AppTaskAction.Continue,
    }),
  })
  .meta({
    id: 'AppTask',
    description:
      'Задание оператора: маркет × корзина в волне. Без закупочной цены и оборота.',
  });

export const AppTaskListSchema = z
  .object({
    active_task_id: z.uuid().nullable().meta({
      description: 'Маркет, взятый мной сейчас; `null` — нет.',
      example: APP_TASK_EXAMPLE.id,
    }),
    assigned: z.array(AppTaskSchema).meta({
      description:
        'Мои задания активных волн. Порядок: мой активный маркет, «На доработке», «Не начат», остальные; внутри — по сроку волны.',
    }),
    free: z.array(AppTaskSchema).meta({
      description:
        'Свободные маркеты активных волн моих регионов («Не начат», «В работе», «На доработке» без назначения); пусто, если `free_store_choice_enabled` выключен.',
    }),
    lock_duration_minutes: z.int().positive().meta({
      description:
        'Таймаут блокировки без активности, мин (параметр `lock_timeout_minutes`).',
      example: 180,
    }),
    lock_reminder_minutes: z.int().positive().meta({
      description:
        'За сколько минут до автоосвобождения приходит напоминание в бот (параметр `lock_reminder_minutes`).',
      example: 15,
    }),
  })
  .meta({ id: 'AppTaskList', description: 'Мои задания и свободные маркеты.' });

export const TakeTaskRequestSchema = z
  .object({
    release_current: z.boolean().default(false).meta({
      description:
        '`true` — атомарно освободить мой текущий маркет и взять этот (макет TasksSwitch «Освободить и перейти»); `false` — 409 `OPERATOR_HAS_ACTIVE_TASK`, если маркет уже есть.',
      example: false,
    }),
  })
  .meta({ id: 'AppTaskTakeRequest', description: 'Взять маркет в работу.' });

export const AppTaskIdSchema = z.uuid().meta({
  description: 'Id задания.',
  example: APP_TASK_EXAMPLE.id,
});

export type AppTask = z.infer<typeof AppTaskSchema>;
export type AppTaskList = z.infer<typeof AppTaskListSchema>;
export type AppTaskLock = z.infer<typeof AppTaskLockSchema>;
export type AppTaskProgress = z.infer<typeof AppTaskProgressSchema>;
export type TakeTaskRequest = z.infer<typeof TakeTaskRequestSchema>;
