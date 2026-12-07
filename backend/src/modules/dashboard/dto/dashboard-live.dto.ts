import { z } from 'zod';
import { RegionFilterField } from '../../wave-weeks/dto/wave-week.dto';
import {
  BasketRefSchema,
  DASHBOARD_EXAMPLE,
  PersonRefSchema,
  StoreRefSchema,
} from './dashboard-common.dto';

const datetime = () => z.iso.datetime({ offset: true });

export const DashboardLiveQuerySchema = z.object({ ...RegionFilterField });

export type DashboardLiveQuery = z.infer<typeof DashboardLiveQuerySchema>;

export const LiveLockSchema = z
  .object({
    task_id: z.uuid().meta({
      description:
        'Задание — для `POST /admin/tasks/{id}/unlock` («Снять блокировку»).',
      example: DASHBOARD_EXAMPLE.taskId,
    }),
    operator: PersonRefSchema,
    store: StoreRefSchema,
    basket: BasketRefSchema,
    wave: z
      .object({
        id: z.uuid().meta({
          description: 'Id волны.',
          example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
        }),
        iso_year: z.int().meta({ description: 'ISO-год.', example: 2026 }),
        number: z.int().meta({ description: 'Номер волны.', example: 51 }),
      })
      .meta({ description: 'Волна задания.' }),
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: DASHBOARD_EXAMPLE.regionId,
    }),
    locked_at: datetime().meta({
      description: 'Когда оператор взял маркет.',
      example: '2026-12-15T05:10:00.000Z',
    }),
    last_activity_at: datetime().meta({
      description: 'Последняя запись оператора в маркете.',
      example: '2026-12-15T06:30:00.000Z',
    }),
    expires_at: datetime().meta({
      description:
        'Автоосвобождение: последняя активность + `lock_timeout_minutes`. Кольцо на карточке — сколько осталось до этого момента.',
      example: '2026-12-15T09:30:00.000Z',
    }),
  })
  .meta({
    id: 'DashboardLiveLock',
    description: 'Оператор, который сейчас в маркете.',
  });

export const DashboardLiveSchema = z
  .object({
    server_time: datetime().meta({
      description:
        'Время сервера — чтобы считать остаток без расхождения часов.',
      example: '2026-12-15T07:30:00.000Z',
    }),
    lock_timeout_minutes: z.int().positive().meta({
      description:
        'Таймаут блокировки без активности, минут (параметр `lock_timeout_minutes`, 180): полный круг кольца.',
      example: 180,
    }),
    lock_reminder_minutes: z.int().positive().meta({
      description:
        'За сколько минут до автоосвобождения приходит напоминание (параметр `lock_reminder_minutes`, 15): с этого момента кольцо предупреждающего цвета.',
      example: 15,
    }),
    items: z.array(LiveLockSchema).meta({
      description: 'Активные блокировки — раньше всех истекающие первыми.',
    }),
  })
  .meta({
    id: 'DashboardLive',
    description:
      '«Сейчас в маркетах»: активные блокировки в регионах пользователя.',
  });

export type DashboardLive = z.infer<typeof DashboardLiveSchema>;
