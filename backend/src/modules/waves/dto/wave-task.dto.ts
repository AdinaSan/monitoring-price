import { z } from 'zod';
import {
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { AssignmentKind, ChainKind, WaveStatus } from '../../../common/enums';
import { UserRefSchema } from '../../baskets/dto/basket.dto';
import { RegionSchema } from '../../regions/dto/region.dto';
import { MarketStatusSchema } from './wave.dto';
import { WAVE_EXAMPLE } from './waves.examples';

const datetime = () => z.iso.datetime({ offset: true });
const booleanQuery = () => z.stringbool();

export const AssignmentKindSchema = z.enum(AssignmentKind).meta({
  description:
    'Как назначен оператор: `permanent` — постоянное закрепление маркета (применено при генерации волны); `basket` — оператор корзины, маркет достался при распределении; `one_time` — разовое на эту волну; `self_picked` — взял сам в режиме свободного выбора (S3).',
  example: AssignmentKind.Permanent,
});

export const WaveTaskSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id задания.', example: WAVE_EXAMPLE.taskId }),
    store: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id маркета.', example: WAVE_EXAMPLE.storeId }),
        name: z
          .string()
          .meta({ description: 'Маркет.', example: 'Makro — Ташкент' }),
        address: z
          .string()
          .nullable()
          .meta({ description: 'Адрес; `null` — не указан.', example: null }),
        chain: z
          .object({
            id: z
              .uuid()
              .meta({ description: 'Id сети.', example: WAVE_EXAMPLE.chainId }),
            name: z.string().meta({ description: 'Сеть.', example: 'Makro' }),
            kind: z.enum(ChainKind).meta({
              description: '`chain` / `bazaar`.',
              example: ChainKind.Chain,
            }),
          })
          .meta({ description: 'Сеть маркета.' }),
      })
      .meta({ description: 'Маркет задания.' }),
    region: RegionSchema.meta({
      description: 'Регион маркета на момент генерации волны.',
    }),
    operator: UserRefSchema.nullable().meta({
      description: 'Назначенный оператор; `null` — свободный маркет.',
    }),
    assignment_kind: AssignmentKindSchema.nullable().meta({
      description: 'Вид назначения; `null` — не назначен.',
    }),
    status: MarketStatusSchema,
    rows_total: z
      .int()
      .min(0)
      .meta({ description: 'Строк (SKU) в задании.', example: 346 }),
    rows_marked: z.int().min(0).meta({
      description: 'Строк, отмеченных оператором (не «Не отмечено»).',
      example: 0,
    }),
    started_at: datetime()
      .nullable()
      .meta({ description: 'Когда впервые взят в работу.', example: null }),
    collected_at: datetime().nullable().meta({
      description: 'Когда сбор завершён (вручную или по сроку).',
      example: null,
    }),
    approved_at: datetime()
      .nullable()
      .meta({ description: 'Когда утверждён.', example: null }),
    version: z.int().positive().meta({
      description: 'Версия задания для оптимистической блокировки.',
      example: 1,
    }),
  })
  .meta({ id: 'WaveTask', description: 'Задание волны: маркет × корзина.' });

export type WaveTask = z.infer<typeof WaveTaskSchema>;

export const WaveTaskPageSchema = paginatedResponseSchema(
  WaveTaskSchema,
  'WaveTaskPage',
);

export const WaveIdParamSchema = z
  .uuid()
  .meta({ description: 'Id волны.', example: WAVE_EXAMPLE.id });

export const ListWaveTasksQuerySchema = PaginationQuerySchema.extend({
  status: MarketStatusSchema.optional().meta({
    description: 'Статус маркета.',
  }),
  region_id: z.uuid().optional().meta({
    description: 'Регион. Чужой регион менеджера даёт пустой список.',
    example: '0194a1b2-0000-7000-8000-000000000001',
  }),
  operator_id: z.uuid().optional().meta({
    description: 'Назначенный оператор.',
    example: WAVE_EXAMPLE.operatorId,
  }),
  unassigned: booleanQuery().optional().meta({
    description: '`true` — только свободные маркеты (без оператора).',
    example: true,
  }),
  unapproved: booleanQuery().optional().meta({
    description:
      '`true` — только неутверждённые маркеты (список для предупреждения Q-08).',
    example: true,
  }),
});

export type ListWaveTasksQuery = z.infer<typeof ListWaveTasksQuerySchema>;

export const ListWavesQuerySchema = PaginationQuerySchema.extend({
  basket_id: z
    .uuid()
    .optional()
    .meta({ description: 'Корзина.', example: WAVE_EXAMPLE.basketId }),
  iso_year: z.coerce
    .number()
    .int()
    .min(2000)
    .max(2100)
    .optional()
    .meta({ description: 'ISO-год недели старта.', example: 2026 }),
  number: z.coerce.number().int().min(1).max(53).optional().meta({
    description:
      'Номер волны (ISO-неделя старта) — волны всех корзин одной недели.',
    example: 50,
  }),
  status: z
    .enum(WaveStatus)
    .optional()
    .meta({ description: '`active` / `closed`.', example: WaveStatus.Active }),
  region_id: z.uuid().optional().meta({
    description:
      'Регион: только волны с заданиями в регионе, счётчики — по нему.',
    example: '0194a1b2-0000-7000-8000-000000000001',
  }),
});

export type ListWavesQuery = z.infer<typeof ListWavesQuerySchema>;
