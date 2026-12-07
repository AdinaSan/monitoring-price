import { z } from 'zod';
import { MetricLevel } from '../../../common/enums';
import { FORMULA_MAX_LENGTH } from '../../metrics/formula';
import { PiSlice } from '../domain/pi-calculation';

const WaveId = z.uuid().meta({
  description: 'Волна.',
  example: '019a8d2e-4c10-7f00-8000-000000000051',
});
const Official = z.boolean().meta({
  description:
    'true — официальный PI: только утверждённые маркеты (Q-41); false — черновик по всем внесённым ценам.',
  example: true,
});

export const PiQuerySchema = z.object({
  wave_id: WaveId,
  official: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true')
    .meta({
      description:
        '`true` (по умолчанию) — официальный PI по утверждённым маркетам; `false` — черновик.',
      example: 'true',
    }),
});

export type PiQuery = z.infer<typeof PiQuerySchema>;

const Id = (description: string) =>
  z.uuid().nullable().meta({ description, example: null });

export const PiItemSchema = z
  .object({
    slice: z.enum(PiSlice).meta({
      description:
        'Разрез: `chain_region` — сеть в регионе; `chain` — сеть во всех регионах; `chain_category` — сеть × категория; `chain_km` — сеть × КМ.',
      example: PiSlice.ChainRegion,
    }),
    chain_id: Id('Сеть (конкурент).'),
    region_id: Id('Регион; null — все регионы.'),
    category_id: Id(
      'Категория в разрезе `chain_category`; null — без категории или не этот разрез.',
    ),
    km_number: z.int().nullable().meta({
      description: 'Номер КМ в разрезе `chain_km`.',
      example: null,
    }),
    pi: z.number().nullable().meta({
      description:
        'PI по формуле метрики `pi` (полная точность; на экране — 2 знака). null — нет найденных SKU.',
      example: 0.989467,
    }),
    found: z
      .int()
      .meta({ description: 'Найдено SKU (входят в PI).', example: 60 }),
    total: z
      .int()
      .meta({ description: 'Всего SKU в разрезе («N из M»).', example: 101 }),
    analog: z
      .int()
      .meta({ description: 'Из найденных — по аналогу.', example: 4 }),
  })
  .meta({ id: 'PiItem' });

export const PiReportSchema = z
  .object({
    wave_id: z.uuid().meta({
      description: 'Волна.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    official: Official,
    formula: z.string().meta({
      description:
        'Формула метрики `pi`, по которой посчитано (из справочника метрик).',
      example:
        'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
    }),
    formula_version: z
      .int()
      .meta({ description: 'Версия формулы.', example: 1 }),
    pending_check: z.int().meta({
      description:
        'Строк с ценой в 2+ раза от нашей, которые ждут проверки офиса и в PI не вошли.',
      example: 0,
    }),
    items: z.array(PiItemSchema).meta({
      description: 'Значения PI по разрезам (сеть, регион, категория, КМ).',
    }),
  })
  .meta({ id: 'PiReport', description: 'Прайс-индекс волны по разрезам.' });

export type PiReportDto = z.infer<typeof PiReportSchema>;

export const MetricPreviewRequestSchema = z
  .object({
    wave_id: WaveId,
    formula: z.string().trim().min(1).max(FORMULA_MAX_LENGTH).meta({
      description: 'Формула (можно несохранённую из редактора).',
      example: 'MEDIAN(competitor_price, found)',
    }),
    level: z.enum(MetricLevel).meta({
      description: 'Уровень: в каких разрезах считать (как у метрики).',
      example: MetricLevel.Sku,
    }),
    official: Official.default(false),
  })
  .meta({ id: 'MetricPreviewRequest' });

export type MetricPreviewRequest = z.infer<typeof MetricPreviewRequestSchema>;

export const MetricPreviewSchema = z
  .object({
    items: z
      .array(
        z.object({
          chain_id: Id('Сеть; null — все.'),
          region_id: Id('Регион; null — все.'),
          sku_id: Id('SKU; null — все.'),
          category_id: Id('Категория; null — все.'),
          km_number: z
            .int()
            .nullable()
            .meta({ description: 'КМ; null — все.', example: null }),
          value: z.number().nullable().meta({
            description:
              'Значение метрики; null — посчитать нельзя (пусто в Excel).',
            example: 14800,
          }),
          rows: z
            .int()
            .meta({ description: 'Строк «SKU × сеть» в разрезе.', example: 6 }),
        }),
      )
      .meta({ description: 'Значения метрики по разрезам.' }),
  })
  .meta({
    id: 'MetricPreview',
    description: 'Значения формулы на данных волны.',
  });

export type MetricPreview = z.infer<typeof MetricPreviewSchema>;

export const PiRecalculateRequestSchema = z
  .object({ wave_id: WaveId })
  .meta({ id: 'PiRecalculateRequest' });

export const PiRecalculateResultSchema = z
  .object({
    snapshots: z.int().meta({
      description:
        'Сколько разрезов записано в снимок (сеть в регионе и сеть во всех регионах).',
      example: 24,
    }),
  })
  .meta({ id: 'PiRecalculateResult' });
