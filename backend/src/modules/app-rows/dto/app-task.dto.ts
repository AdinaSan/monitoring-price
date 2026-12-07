import { z } from 'zod';
import { ChainKind, MarketStatus } from '../../../common/enums';
import { AppTaskAction, AppTaskAssignment } from '../domain/app-task-action';
import { APP_TASK_EXAMPLE } from './app-rows.examples';

const datetime = () => z.iso.datetime({ offset: true });
const E = APP_TASK_EXAMPLE;

/**
 * `AppTask` по контракту `app-collection.md`. Локальная копия схемы модуля `app-tasks`
 * (BE-3.01, строится параллельно); после слияния координатор оставит одну.
 */
export const AppTaskSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Задание: маркет × корзина в волне.',
      example: E.id,
    }),
    wave: z
      .object({
        id: z.uuid().meta({ description: 'Id волны.', example: E.wave.id }),
        number: z.string().meta({
          description: 'Номер волны: ISO-год и неделя старта.',
          example: E.wave.number,
        }),
        starts_at: datetime().meta({
          description: 'Старт волны.',
          example: E.wave.starts_at,
        }),
        ends_at: datetime().meta({
          description: 'Срок сбора.',
          example: E.wave.ends_at,
        }),
      })
      .meta({ description: 'Волна.' }),
    basket: z
      .object({
        id: z.uuid().meta({ description: 'Id корзины.', example: E.basket.id }),
        code: z
          .string()
          .meta({ description: 'Код корзины.', example: E.basket.code }),
        name: z
          .string()
          .meta({ description: 'Название.', example: E.basket.name }),
      })
      .meta({ description: 'Корзина.' }),
    store: z
      .object({
        id: z.uuid().meta({ description: 'Id маркета.', example: E.store.id }),
        name: z
          .string()
          .meta({ description: 'Маркет.', example: E.store.name }),
        chain_name: z
          .string()
          .meta({ description: 'Сеть.', example: E.store.chain_name }),
        kind: z.enum(ChainKind).meta({
          description: '`chain` — сеть, `bazaar` — базар.',
          example: E.store.kind,
        }),
        address: z.string().nullable().meta({
          description: 'Адрес; `null` — не указан.',
          example: E.store.address,
        }),
      })
      .meta({ description: 'Маркет.' }),
    status: z.enum(MarketStatus).meta({
      description:
        'Статус маркета: `not_started`, `in_progress`, `collected`, `rework`, `approved`, `not_collected`.',
      example: E.status,
    }),
    progress: z
      .object({
        done: z.int().min(0).meta({
          description: 'Строк не в `not_marked`.',
          example: E.progress.done,
        }),
        total: z
          .int()
          .min(0)
          .meta({ description: 'Всего строк.', example: E.progress.total }),
        attention: z.int().min(0).meta({
          description: 'Строк «Внимание».',
          example: E.progress.attention,
        }),
        rework: z.int().min(0).meta({
          description: 'Строк «На доработке».',
          example: E.progress.rework,
        }),
      })
      .meta({ description: 'Прогресс сбора.' }),
    lock: z
      .object({
        is_mine: z
          .boolean()
          .meta({ description: 'Маркет взят мной.', example: E.lock.is_mine }),
        locked_by_name: z.string().nullable().meta({
          description: 'Кто взял — только имя, без контактов.',
          example: E.lock.locked_by_name,
        }),
        locked_at: datetime().meta({
          description: 'Когда взят.',
          example: E.lock.locked_at,
        }),
        expires_at: datetime().meta({
          description: 'Когда освободится без активности.',
          example: E.lock.expires_at,
        }),
        last_activity_at: datetime().meta({
          description: 'Последняя запись строки или взятие.',
          example: E.lock.last_activity_at,
        }),
      })
      .nullable()
      .meta({ description: 'Активная блокировка; `null` — маркет свободен.' }),
    assignment: z.enum(AppTaskAssignment).meta({
      description:
        '`permanent` — постоянный, `one_time` — разовый, `free` — свободный маркет.',
      example: AppTaskAssignment.Permanent,
    }),
    action: z.enum(AppTaskAction).meta({
      description:
        'Кнопка карточки: `start` — начать, `continue` — продолжить, `fix` — исправить (на доработке), `open` — открыть (собрано/закрыто), `busy` — занят другим.',
      example: AppTaskAction.Continue,
    }),
  })
  .meta({
    id: 'AppTask',
    description: 'Задание оператора (маркет × корзина в волне).',
  });

export type AppTask = z.infer<typeof AppTaskSchema>;
