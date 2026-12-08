import { z } from 'zod';
import {
  AppliedFilters,
  EXAMPLE,
  FormulaFields,
  IndexFilterQuery,
  IndexValueFields,
  IndexWaveSchema,
  WaveIdQuery,
} from './index-common.dto';

/** Разрез PI одной волны (BE-11.01). Общего PI «по рынку» нет (Q-41). */
export enum IndexSlice {
  /** Сеть: по всем видимым регионам (или по региону фильтра). */
  Chain = 'chain',
  /** Сеть в каждом регионе. */
  ChainRegion = 'chain_region',
  /** Сеть × категория. */
  ChainCategory = 'chain_category',
  /** Сеть × КМ. */
  ChainKm = 'chain_km',
}

export const IndexQuerySchema = z.object({
  wave_id: WaveIdQuery,
  slice: z.enum(IndexSlice).default(IndexSlice.Chain).meta({
    description:
      'Разрез: `chain` (по умолчанию) — сеть; `chain_region` — сеть в каждом регионе; `chain_category` — сеть × категория; `chain_km` — сеть × КМ.',
    example: IndexSlice.Chain,
  }),
  ...IndexFilterQuery,
});

export type IndexQuery = z.infer<typeof IndexQuerySchema>;

const Dimensions = {
  chain_id: z.uuid().nullable().meta({
    description: 'Сеть (конкурент).',
    example: EXAMPLE.chain,
  }),
  region_id: z.uuid().nullable().meta({
    description: 'Регион в разрезе `chain_region`; иначе null.',
    example: null,
  }),
  category_id: z.uuid().nullable().meta({
    description:
      'Категория в разрезе `chain_category` (null — SKU без категории или другой разрез).',
    example: null,
  }),
  km_number: z.int().nullable().meta({
    description: 'Номер КМ в разрезе `chain_km`.',
    example: null,
  }),
};

export const IndexItemSchema = z
  .object({ ...Dimensions, ...IndexValueFields })
  .meta({ id: 'IndexItem', description: 'PI в разрезе.' });

export const IndexReportSchema = z
  .object({
    wave: IndexWaveSchema,
    slice: z.enum(IndexSlice).meta({
      description: 'Разрез ответа.',
      example: IndexSlice.Chain,
    }),
    ...AppliedFilters,
    ...FormulaFields,
    pending_check: z.int().meta({
      description:
        'Строк с ценой в 2+ раза от нашей, которые ждут проверки офиса и в PI не вошли.',
      example: 0,
    }),
    items: z.array(IndexItemSchema).meta({ description: 'PI по разрезу.' }),
  })
  .meta({ id: 'IndexReport', description: 'PI волны в разрезе.' });

export type IndexReportDto = z.infer<typeof IndexReportSchema>;

export const BasketIndexesQuerySchema = z
  .object({
    iso_year: z.coerce.number().int().optional().meta({
      description:
        'ISO-год недели; вместе с `number`. Без них — последняя неделя с собранными волнами.',
      example: 2026,
    }),
    number: z.coerce.number().int().min(1).max(53).optional().meta({
      description: 'Номер волны (ISO-неделя); вместе с `iso_year`.',
      example: 45,
    }),
    ...IndexFilterQuery,
  })
  .refine(
    (query) => (query.iso_year === undefined) === (query.number === undefined),
    { error: 'iso_year и number задаются только вместе', path: ['number'] },
  );

export type BasketIndexesQuery = z.infer<typeof BasketIndexesQuerySchema>;

export const BasketIndexItemSchema = z
  .object({
    basket_id: z
      .uuid()
      .meta({ description: 'Корзина.', example: EXAMPLE.basket }),
    chain_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Сеть (конкурент).', example: EXAMPLE.chain }),
    ...IndexValueFields,
  })
  .meta({ id: 'BasketIndexItem', description: 'PI сети по корзине.' });

export const BasketIndexesSchema = z
  .object({
    iso_year: z.int().nullable().meta({
      description: 'ISO-год недели; null — волн нет.',
      example: 2026,
    }),
    number: z.int().nullable().meta({
      description: 'Номер волны; null — волн нет.',
      example: 45,
    }),
    ...AppliedFilters,
    ...FormulaFields,
    waves: z.array(IndexWaveSchema).meta({
      description:
        'Волны недели по корзинам: собранная или загруженные из Excel (по одной на регион).',
    }),
    items: z.array(BasketIndexItemSchema).meta({
      description:
        'PI по конкурентам и корзинам («—» в макете — сети нет в корзине: такой пары просто нет).',
    }),
  })
  .meta({
    id: 'BasketIndexes',
    description: 'PI по конкурентам и корзинам одной недели.',
  });

export type BasketIndexesDto = z.infer<typeof BasketIndexesSchema>;
