import { z } from 'zod';
import { MarketStatus, WaveStatus } from '../../../../common/enums';
import { MarketStatusSchema } from '../../../waves/dto/wave.dto';

export const BOUND_BASKETS_EXAMPLE = [
  {
    id: '0194a1b2-0000-7000-8000-000000000091',
    code: 'KVI',
    name: 'KVI',
    current_wave: {
      id: '0194a1b2-0000-7000-8000-0000000000c1',
      iso_year: 2026,
      number: 50,
      status: WaveStatus.Active,
      starts_at: '2026-12-06T19:00:00.000Z',
      ends_at: '2026-12-09T19:00:00.000Z',
      task_status: MarketStatus.InProgress,
    },
  },
  {
    id: '0194a1b2-0000-7000-8000-000000000092',
    code: 'FIRST_PRICE',
    name: 'First Price',
    current_wave: null,
  },
] as const;

export const BoundBasketWaveSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id волны.',
      example: '0194a1b2-0000-7000-8000-0000000000c1',
    }),
    iso_year: z.int().meta({
      description: 'ISO-год недели старта волны.',
      example: 2026,
    }),
    number: z.int().min(1).max(53).meta({
      description: 'Номер волны (ISO-неделя старта).',
      example: 50,
    }),
    status: z.enum(WaveStatus).meta({
      id: 'WaveStatus',
      description:
        'Статус волны: `active` — идёт сбор, `closed` — закрыта (по сроку или досрочно).',
      example: WaveStatus.Active,
    }),
    starts_at: z.iso.datetime({ offset: true }).meta({
      description: 'Старт волны, ISO 8601.',
      example: '2026-12-06T19:00:00.000Z',
    }),
    ends_at: z.iso.datetime({ offset: true }).meta({
      description: 'Срок сбора, ISO 8601.',
      example: '2026-12-09T19:00:00.000Z',
    }),
    task_status: MarketStatusSchema.nullable().meta({
      description:
        'Статус этого маркета в волне; `null` — задания нет (маркет привязан к корзине после старта волны).',
    }),
  })
  .meta({
    id: 'BoundBasketWave',
    description: 'Волна корзины и состояние маркета в ней.',
  });

export const BoundBasketSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id корзины.',
      example: BOUND_BASKETS_EXAMPLE[0].id,
    }),
    code: z.string().meta({ description: 'Код корзины.', example: 'KVI' }),
    name: z.string().meta({ description: 'Название корзины.', example: 'KVI' }),
    current_wave: BoundBasketWaveSchema.nullable().meta({
      description:
        'Текущая волна корзины для этого маркета. У корзины может быть несколько волн одновременно: берётся идущая (`active`) волна, в которой у маркета есть задание (из таких — самая поздняя по старту); если такой нет — последняя по старту волна корзины. `null` — у корзины ещё не было волн.',
    }),
  })
  .meta({
    id: 'BoundBasket',
    description:
      'Корзина, привязанная к маркету (из неё создаются задания волны «маркет × корзина»).',
  });

export type BoundBasket = z.infer<typeof BoundBasketSchema>;
