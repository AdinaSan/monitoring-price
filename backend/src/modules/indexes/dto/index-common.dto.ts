import { z } from 'zod';
import { WaveSource } from '../domain/index-wave';

/** Примеры id для Swagger. */
export const EXAMPLE = {
  wave: '019a8d2e-4c10-7f00-8000-000000000051',
  basket: '0194a1b2-0000-7000-8000-0000000000b1',
  region: '0194a1b2-0000-7000-8000-0000000000d1',
  chain: '0194a1b2-0000-7000-8000-0000000000c1',
  category: '0194a1b2-0000-7000-8000-0000000000e1',
  sku: '0194a1b2-0000-7000-8000-0000000000a1',
} as const;

const queryFlag = (fallback: 'true' | 'false', description: string) =>
  z
    .enum(['true', 'false'])
    .default(fallback)
    .transform((value) => value === 'true')
    .meta({ description, example: fallback });

/** Общие параметры запросов индексов: официальный PI или черновик, без аналогов, регион. */
export const IndexFilterQuery = {
  official: queryFlag(
    'true',
    '`true` (по умолчанию) — официальный PI: только утверждённые маркеты (Q-41); `false` — черновик по всем внесённым ценам. Загруженные из Excel волны всегда официальные.',
  ),
  exact_only: queryFlag(
    'false',
    '`true` — «только точные совпадения»: цены аналогов не входят в PI и медиану, SKU остаётся в «N из M» как не найденный. По умолчанию `false`.',
  ),
  region_id: z.uuid().optional().meta({
    description:
      'Только этот регион (из своих; чужой — 403). Без него — все видимые регионы, сеть считается по всем регионам вместе.',
    example: EXAMPLE.region,
  }),
};

export const WaveIdQuery = z.uuid().meta({
  description:
    'Волна: собранная (`/admin/waves`) или загруженная из Excel (`/admin/history-waves`).',
  example: EXAMPLE.wave,
});

/** Поля ответа о применённых фильтрах. */
export const AppliedFilters = {
  official: z.boolean().meta({
    description: 'Официальный PI (true) или черновик (false).',
    example: true,
  }),
  exact_only: z.boolean().meta({
    description: 'Только точные совпадения (без аналогов).',
    example: false,
  }),
  region_id: z.uuid().nullable().meta({
    description: 'Регион фильтра; null — все видимые регионы.',
    example: null,
  }),
};

export const FormulaFields = {
  formula: z.string().meta({
    description:
      'Формула метрики `pi` из «Метрики и формулы», по которой посчитано.',
    example:
      'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
  }),
  formula_version: z
    .int()
    .meta({ description: 'Версия формулы `pi`.', example: 1 }),
};

export const IndexWaveSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id волны.', example: EXAMPLE.wave }),
    basket_id: z
      .uuid()
      .meta({ description: 'Корзина волны.', example: EXAMPLE.basket }),
    source: z.enum(WaveSource).meta({
      description:
        '`collected` — собрана операторами; `imported` — прошлая волна, загруженная из Excel (пометка «загружено»).',
      example: WaveSource.Collected,
    }),
    iso_year: z.int().meta({ description: 'ISO-год недели.', example: 2026 }),
    number: z
      .int()
      .meta({ description: 'Номер волны (ISO-неделя старта).', example: 45 }),
    starts_at: z.iso.datetime({ offset: true }).meta({
      description: 'Старт волны.',
      example: '2026-11-02T00:00:00+05:00',
    }),
    ends_at: z.iso.datetime({ offset: true }).nullable().meta({
      description:
        'Срок сбора — полночь после последнего дня; null у загруженной из Excel.',
      example: '2026-11-05T00:00:00+05:00',
    }),
    region_id: z.uuid().nullable().meta({
      description: 'Регион загруженной волны; null у собранной (все регионы).',
      example: null,
    }),
  })
  .meta({ id: 'IndexWave', description: 'Волна, по которой посчитан индекс.' });

/** Значение PI с покрытием «N из M» и долей аналогов. */
export const IndexValueFields = {
  pi: z.number().nullable().meta({
    description:
      'PI = Σ(наша × Q) / Σ(конкурент × Q) по формуле `pi`, полная точность (на экране — 2 знака и смысл словами: «0,91 · дешевле на 9%»). null — нет найденных SKU.',
    example: 0.989467,
  }),
  found: z.int().meta({
    description: 'Найдено SKU (входят в PI): N в «N из M».',
    example: 60,
  }),
  total: z
    .int()
    .meta({ description: 'Всего SKU в разрезе: M в «N из M».', example: 101 }),
  analog: z
    .int()
    .meta({ description: 'Из найденных — по аналогу.', example: 4 }),
  analog_share: z.number().nullable().meta({
    description:
      'Доля аналогов среди найденных (метрика `analog_share`, 0–1); null — ничего не найдено.',
    example: 0.0667,
  }),
};

/** Ссылка на SKU в списках. */
export const SkuRefSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id SKU.', example: EXAMPLE.sku }),
    code: z
      .string()
      .meta({ description: 'Код SAP или M-код.', example: '101010102-00005' }),
    name: z.string().meta({
      description: 'Название.',
      example: 'Hydrolife_Вода Eco без газа 1,5л [6]*',
    }),
  })
  .meta({ id: 'IndexSkuRef', description: 'SKU.' });

export function toWaveDto(wave: {
  id: string;
  basketId: string;
  source: WaveSource;
  isoYear: number;
  number: number;
  startsAt: Date;
  endsAt: Date | null;
  regionId: string | null;
}): z.infer<typeof IndexWaveSchema> {
  return {
    id: wave.id,
    basket_id: wave.basketId,
    source: wave.source,
    iso_year: wave.isoYear,
    number: wave.number,
    starts_at: wave.startsAt.toISOString(),
    ends_at: wave.endsAt?.toISOString() ?? null,
    region_id: wave.regionId,
  };
}
