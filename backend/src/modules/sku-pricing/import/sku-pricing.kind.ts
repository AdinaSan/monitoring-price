import { z } from 'zod';
import { ImportKind } from '../../../common/enums';
import { commercialField } from '../../../common/security/commercial-fields';
import { SalesPeriodSchema } from '../../basket-versions/import/basket-import.kind';
import { ImportColumnsSchema } from '../../imports/dto/import-session.dto';
import type { ImportSpec } from '../../imports/import-spec';
import { PRICING_SKU_EXAMPLE } from '../dto/sku-pricing.fields';
import { PricingSheet } from './sku-pricing.columns';

const price = (description: string, example: number | null) =>
  z.int().positive().nullable().meta({ description, example });
const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });
const codes = (description: string, example: string[]) =>
  z.array(z.string()).meta({ description, example });

const valueFields = {
  price: price(
    'Лист «Цены»: цена на полке, сум; `null` — лист «Продажи».',
    4790,
  ),
  regular_price: price('Лист «Цены»: цена без акции, сум.', null),
  promo_until: z.iso.date().nullable().meta({
    description:
      'Лист «Цены»: последний день акции; `null` — нет (пусто или 9999-12-31).',
    example: null,
  }),
  sales_volume: commercialField(
    z.number().nonnegative().nullable(),
    'Лист «Продажи»: объём продаж, шт/кг.',
    null,
  ),
  purchase_price: commercialField(
    z.number().nonnegative().nullable(),
    'Лист «Продажи»: закупочная цена, сум; 0 и пусто → `null`.',
    null,
  ),
};

export const PricingSheetSchema = z.enum(PricingSheet).meta({
  id: 'PricingSheet',
  description:
    'Лист файла «Цены и продажи»: `prices` — «Цены» (магазин + SKU), `sales` — «Продажи» (SKU).',
  example: PricingSheet.Prices,
});

/** Строка любого из двух листов: чужие поля — `null`. */
export const SkuPricingImportValuesSchema = z
  .object({
    sheet: PricingSheetSchema,
    sheet_row: z.int().positive().meta({
      description: 'Номер строки на листе Excel.',
      example: 88,
    }),
    our_store_id: z.uuid().nullable().meta({
      description:
        'Наш магазин; `null` — код не найден или строка листа «Продажи».',
      example: null,
    }),
    store_code: z.string().nullable().meta({
      description: 'Код магазина из файла (приведён к виду `K097`).',
      example: 'K097',
    }),
    store_name: z.string().nullable().meta({
      description: 'Название магазина в справочнике.',
      example: 'Korzinka Чиланзар',
    }),
    sku_id: z.uuid().nullable().meta({
      description: 'SKU справочника; `null` — код не найден.',
      example: PRICING_SKU_EXAMPLE.sku_id,
    }),
    sku_code: z.string().nullable().meta({
      description: 'Код SAP из файла.',
      example: PRICING_SKU_EXAMPLE.sku_code,
    }),
    sku_name: z.string().nullable().meta({
      description: 'Наименование SKU в справочнике.',
      example: PRICING_SKU_EXAMPLE.sku_name,
    }),
    ...valueFields,
    previous: z.object(valueFields).nullable().meta({
      description: 'Что записано сейчас; `null` — значения ещё нет.',
    }),
  })
  .meta({
    id: 'SkuPricingImportValues',
    description: 'Строка файла «Цены и продажи» после разбора.',
  });
export type SkuPricingImportValues = z.infer<
  typeof SkuPricingImportValuesSchema
>;

export const PricingSheetReportSchema = z
  .object({
    sheet: PricingSheetSchema,
    sheet_name: z
      .string()
      .meta({ description: 'Имя листа в файле.', example: 'Цены' }),
    header_row: z
      .int()
      .positive()
      .meta({ description: 'Строка заголовка на листе.', example: 1 }),
    rows_total: count('Строк с данными.', 1240),
    rows_with_errors: count('Строк с ошибками.', 2),
    create: count('Строк «новое».', 40),
    update: count('Строк «изменится».', 310),
    unchanged: count('Строк «без изменений».', 888),
    columns: ImportColumnsSchema,
  })
  .meta({
    id: 'PricingSheetReport',
    description: 'Сводка по одному листу файла.',
  });
export type PricingSheetReport = z.infer<typeof PricingSheetReportSchema>;

export const SkuPricingImportDetailsSchema = z.object({
  sheets: z.array(PricingSheetReportSchema).meta({
    description:
      'Листы, найденные в файле (один или два). Чего нет в файле — не меняется.',
  }),
  sales_period: SalesPeriodSchema.nullable().meta({
    description:
      'Период объёма продаж: из формы, иначе из заголовка колонки; `null` — листа «Продажи» нет.',
  }),
  keeps_purchase: z.boolean().meta({
    description:
      '`true` — колонки «Закупочная цена» на листе «Продажи» нет: записанный закуп останется прежним.',
    example: false,
  }),
  unknown_store_codes: codes(
    'Коды магазинов, которых нет в «Наших магазинах» (до 100, без повторов).',
    ['K999'],
  ),
  unknown_sku_codes: codes(
    'Коды SAP, которых нет в справочнике SKU (до 100, без повторов).',
    ['101099999-00001'],
  ),
});
export type SkuPricingImportDetails = z.infer<
  typeof SkuPricingImportDetailsSchema
>;

const written = (description: string) =>
  z
    .object({
      created: count('Создано.', 40),
      updated: count('Изменено.', 310),
      unchanged: count('Без изменений.', 890),
    })
    .nullable()
    .meta({ description });

export const SkuPricingImportResultSchema = z
  .object({
    prices: written('Записано цен; `null` — листа «Цены» в файле не было.'),
    sales: written(
      'Записано строк продаж; `null` — листа «Продажи» в файле не было.',
    ),
  })
  .meta({
    id: 'SkuPricingImportResult',
    description: 'Итог применения «Цен и продаж».',
  });
export type SkuPricingImportResult = z.infer<
  typeof SkuPricingImportResultSchema
>;

export const SKU_PRICING_IMPORT_SPEC: ImportSpec<
  SkuPricingImportValues,
  SkuPricingImportDetails,
  SkuPricingImportResult
> = {
  kind: ImportKind.SkuPricing,
  values: SkuPricingImportValuesSchema,
  details: SkuPricingImportDetailsSchema,
  result: SkuPricingImportResultSchema,
};
