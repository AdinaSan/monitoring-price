import { z } from 'zod';
import { ChainKind, ImportKind } from '../../common/enums';
import type { ImportSpec } from '../imports/import-spec';

/** Разобранные значения строки (хранятся в отчёте и идут в запись). */
export const CompetitorImportValuesSchema = z
  .object({
    competitor: z
      .string()
      .nullable()
      .meta({ description: 'Название конкурента.', example: 'Makro' }),
    kind: z.enum(ChainKind).nullable().meta({
      description: 'Вид: «Сеть» — `chain`, «Базар» — `bazaar`.',
      example: ChainKind.Chain,
    }),
    city: z.string().nullable().meta({
      description: 'Город, как записан в файле.',
      example: 'Ташкент',
    }),
    store: z
      .string()
      .nullable()
      .meta({ description: 'Название маркета.', example: 'Чиланзар' }),
    address: z.string().nullable().meta({
      description: 'Адрес; `null` — не указан.',
      example: 'ул. Бунёдкор, 12',
    }),
    our_store_code: z.string().nullable().meta({
      description:
        'Код нашего магазина для сравнения (обычно у базара); `null` — без пары.',
      example: null,
    }),
  })
  .meta({
    id: 'CompetitorImportValues',
    description: 'Значения строки после разбора; `null` — ячейка пуста.',
  });
export type CompetitorImportValues = z.infer<
  typeof CompetitorImportValuesSchema
>;

/** Что будет создано — сводка для подтверждения. */
export const CompetitorImportPlanSchema = z
  .object({
    new_competitors: z
      .array(
        z.object({
          name: z
            .string()
            .meta({ description: 'Название из файла.', example: 'Makro' }),
          kind: z.enum(ChainKind).meta({
            description: 'Вид.',
            example: ChainKind.Chain,
          }),
        }),
      )
      .meta({ description: 'Конкуренты, которых ещё нет, — будут созданы.' }),
    new_stores: z.int().min(0).meta({
      description: 'Сколько маркетов будет создано.',
      example: 3,
    }),
    new_stores_by_city: z
      .array(
        z.object({
          city_id: z.uuid().meta({
            description: 'Id города.',
            example: '0194a1b2-0000-7000-8000-0000000000c1',
          }),
          city_name_ru: z
            .string()
            .meta({ description: 'Город на русском.', example: 'Ташкент' }),
          city_name_uz: z.string().meta({
            description: 'Город на узбекском (нет перевода — русское).',
            example: 'Toşkent',
          }),
          city_name_en: z.string().meta({
            description: 'Город на английском (нет перевода — русское).',
            example: 'Tashkent',
          }),
          stores: z
            .int()
            .min(1)
            .meta({ description: 'Новых маркетов в городе.', example: 2 }),
        }),
      )
      .meta({ description: 'Новые маркеты по городам, в порядке файла.' }),
    unchanged_stores: z.int().min(0).meta({
      description: 'Маркетов уже есть — не изменятся.',
      example: 4,
    }),
  })
  .meta({
    id: 'CompetitorImportPlan',
    description:
      'Что создаст применение (строки без ошибок). Ничего не удаляется и не изменяется.',
  });
export type CompetitorImportPlan = z.infer<typeof CompetitorImportPlanSchema>;

export const CompetitorImportResultSchema = z
  .object({
    competitors_created: z
      .int()
      .min(0)
      .meta({ description: 'Создано конкурентов.', example: 1 }),
    stores_created: z
      .int()
      .min(0)
      .meta({ description: 'Создано маркетов.', example: 3 }),
    unchanged: z
      .int()
      .min(0)
      .meta({ description: 'Маркетов без изменений.', example: 4 }),
  })
  .meta({
    id: 'CompetitorImportResult',
    description: 'Итог применения загрузки конкурентов.',
  });
export type CompetitorImportResult = z.infer<
  typeof CompetitorImportResultSchema
>;

export const COMPETITORS_IMPORT_SPEC: ImportSpec<
  CompetitorImportValues,
  CompetitorImportPlan,
  CompetitorImportResult
> = {
  kind: ImportKind.Competitors,
  values: CompetitorImportValuesSchema,
  details: CompetitorImportPlanSchema,
  result: CompetitorImportResultSchema,
};
