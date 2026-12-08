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

/** Чем группировать отчёт (BE-11.05). */
export enum ReportGroup {
  Category = 'category',
  Km = 'km',
}

export const CategoryReportQuerySchema = z.object({
  wave_id: WaveIdQuery,
  by: z.enum(ReportGroup).default(ReportGroup.Category).meta({
    description:
      '`category` (по умолчанию) — категория × конкурент; `km` — КМ × конкурент.',
    example: ReportGroup.Category,
  }),
  ...IndexFilterQuery,
});

export type CategoryReportQuery = z.infer<typeof CategoryReportQuerySchema>;

export const CategoryReportItemSchema = z
  .object({
    category_id: z.uuid().nullable().meta({
      description:
        'Категория (при `by = category`; null — SKU без категории или `by = km`).',
      example: EXAMPLE.category,
    }),
    km_number: z.int().nullable().meta({
      description:
        'Номер КМ (при `by = km`; null — без КМ или `by = category`).',
      example: null,
    }),
    chain_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Сеть (конкурент).', example: EXAMPLE.chain }),
    ...IndexValueFields,
    cheaper: z.int().meta({
      description: 'SKU, где мы дешевле конкурента (метрика `cheaper_count`).',
      example: 31,
    }),
    pricier: z.int().meta({
      description: 'SKU, где мы дороже (метрика `pricier_count`).',
      example: 22,
    }),
    equal: z.int().meta({
      description:
        'SKU с той же ценой — только полное совпадение (метрика `equal_count`).',
      example: 7,
    }),
  })
  .meta({
    id: 'CategoryReportItem',
    description: 'Строка отчёта: группа × конкурент.',
  });

export const CategoryReportSchema = z
  .object({
    wave: IndexWaveSchema,
    by: z.enum(ReportGroup).meta({
      description: 'Группировка отчёта.',
      example: ReportGroup.Category,
    }),
    ...AppliedFilters,
    ...FormulaFields,
    items: z.array(CategoryReportItemSchema).meta({
      description: 'Строки отчёта: группа × конкурент.',
    }),
  })
  .meta({
    id: 'CategoryReport',
    description:
      'Отчёт по категориям или КМ: PI, покрытие, аналоги, дешевле/дороже.',
  });

export type CategoryReportDto = z.infer<typeof CategoryReportSchema>;
