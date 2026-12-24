import { z } from 'zod';
import { ImportKind, PackUnit, SkuSet } from '../../common/enums';
import { SkuSetSchema } from '../skus/dto/sku-fields.schemas';
import type { ImportSpec } from '../imports/import-spec';

/** Разобранные значения строки файла справочника (хранятся в отчёте и идут в запись). */
export const SkuImportValuesSchema = z
  .object({
    code: z
      .string()
      .nullable()
      .meta({ description: 'Код SAP.', example: '101010102-00005' }),
    name: z.string().nullable().meta({
      description: 'Наименование.',
      example: 'Hydrolife_Вода Eco без газа 1,5л',
    }),
    category_sap_code: z.string().nullable().meta({
      description:
        'Код категории SAP; `null` — не указан (у существующего SKU не меняется).',
      example: '101010102',
    }),
    category_name: z.string().nullable().meta({
      description:
        'Название категории (русское), если в файле нет кода SAP категории. Категория ищется по названию без учёта регистра; если её нет — создаётся при применении загрузки. `null` — не указано.',
      example: 'Прохладительные напитки и снеки',
    }),
    brand: z
      .string()
      .nullable()
      .meta({ description: 'Бренд.', example: 'Hydrolife' }),
    pack_qty: z
      .number()
      .nullable()
      .meta({ description: 'Фасовка, количество.', example: 1.5 }),
    pack_unit: z.enum(PackUnit).nullable().meta({
      description:
        'Фасовка, единица (`г`, `кг`, `мл`, `л`, `шт` в файле приводятся к кодам).',
      example: PackUnit.Liter,
    }),
    spec: z
      .string()
      .nullable()
      .meta({ description: '«Что искать».', example: null }),
    ean: z
      .string()
      .nullable()
      .meta({ description: 'Штрихкод EAN.', example: '4780012345011' }),
    km_number: z
      .int()
      .nullable()
      .meta({ description: 'Номер категории (колонка «КМ»).', example: 1 }),
    sets: z
      .array(SkuSetSchema)
      .nullable()
      .default(null)
      .meta({
        description:
          'Наборы из колонки «Набор» — заменят текущие целиком; `null` — колонки нет или ячейка пуста: наборы не меняются.',
        example: [SkuSet.Kvi, SkuSet.Top],
      }),
  })
  .meta({
    id: 'SkuImportValues',
    description:
      'Значения строки после разбора. `null` — ячейка пуста: у существующего SKU поле не меняется.',
  });

export type SkuImportValues = z.infer<typeof SkuImportValuesSchema>;

export const SkuImportResultSchema = z
  .object({
    created: z.int().min(0).meta({ description: 'Создано SKU.', example: 12 }),
    updated: z.int().min(0).meta({ description: 'Изменено SKU.', example: 30 }),
    unchanged: z
      .int()
      .min(0)
      .meta({ description: 'Без изменений.', example: 404 }),
    categories_created: z.int().min(0).optional().meta({
      description:
        'Создано категорий по названию из колонки «Категория» (тех, что не было в справочнике); нет поля — ни одной.',
      example: 9,
    }),
  })
  .meta({
    id: 'SkuImportResult',
    description: 'Итог применения загрузки справочника.',
  });

export type SkuImportResult = z.infer<typeof SkuImportResultSchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const SkuSetChangeSchema = z
  .object({
    set: SkuSetSchema,
    added: count(
      'Сколько SKU добавится в набор (в том числе новых в справочнике).',
      12,
    ),
    removed: count(
      'Сколько SKU уйдёт из набора: в колонке «Набор» указаны другие.',
      3,
    ),
    kept: count('Сколько SKU файла были в наборе и останутся.', 85),
  })
  .meta({
    id: 'SkuSetChange',
    description:
      'Как загрузка изменит состав набора: «KVI: добавится 12, уйдёт 3».',
  });

/** Данные сессии: изменения наборов; `null` — колонки «Набор» в файле нет (или старая сессия). */
export const SkuImportDetailsSchema = z
  .object({ set_changes: z.array(SkuSetChangeSchema).nullable() })
  .nullable();

export type SkuImportDetails = z.infer<typeof SkuImportDetailsSchema>;

export const SKU_IMPORT_SPEC: ImportSpec<
  SkuImportValues,
  SkuImportDetails,
  SkuImportResult
> = {
  kind: ImportKind.SkuCatalog,
  values: SkuImportValuesSchema,
  details: SkuImportDetailsSchema,
  result: SkuImportResultSchema,
};
