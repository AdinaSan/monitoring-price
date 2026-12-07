import { z } from 'zod';
import { ImportKind } from '../../../common/enums';
import { commercialField } from '../../../common/security/commercial-fields';
import type { ImportSpec } from '../../imports/import-spec';
import { StorePriceKind } from './store-price-columns';
import {
  BasketVersionRefSchema,
  VersionComparisonSchema,
} from '../dto/version-comparison.dto';
import { VERSION_EXAMPLE } from '../dto/basket-versions.examples';

const isoDate = () => z.iso.date();

const price = (description: string, example: number | null) =>
  z.int().positive().nullable().meta({ description, example });

const ourFields = {
  our_price: price('РЦ Korzinka, сум.', 4790),
  our_regular_price: price(
    'Цена без РМ, сум; `null` — нет (#N/A в файле).',
    null,
  ),
  our_promo_until: isoDate().nullable().meta({
    description: 'Срок РМ; `null` — акции нет (пусто или 9999-12-31 в файле).',
    example: null,
  }),
  sales_volume: commercialField(
    z.number().nonnegative().nullable(),
    'Объём продаж, шт/кг (вес в PI).',
    70452,
  ),
  purchase_price: commercialField(
    z.number().nonnegative().nullable(),
    'Закупочная цена за единицу, сум; 0 и пусто → `null` (Q-35).',
    4172,
  ),
};

const StorePriceValueSchema = z
  .object({
    our_store_id: z.uuid().meta({
      description: 'Магазин Korzinka.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    code: z.string().meta({ description: 'Код магазина.', example: 'K097' }),
    price: z
      .int()
      .positive()
      .meta({ description: 'Цена магазина, сум.', example: 12_900 }),
    regular_price: z.int().positive().nullable().meta({
      description: 'Цена без акции, сум; `null` — колонки нет или пусто.',
      example: null,
    }),
  })
  .meta({ id: 'BasketImportStorePrice' });

/** Значения строки файла корзины: из файла, из справочника и из активной версии. */
export const BasketImportValuesSchema = z
  .object({
    sku_id: z.uuid().nullable().meta({
      description: 'SKU справочника; `null` — код не найден.',
      example: VERSION_EXAMPLE.skuId,
    }),
    sku_code: z
      .string()
      .nullable()
      .meta({ description: 'Код SAP из файла.', example: '101010102-00005' }),
    name: z.string().nullable().meta({
      description: 'Наименование из файла (справочно).',
      example: 'Hydrolife_Вода Eco без газа 1,5л [6]*',
    }),
    catalog_name: z.string().nullable().meta({
      description: 'Наименование SKU в справочнике.',
      example: 'Hydrolife_Вода Eco без газа 1,5л',
    }),
    ...ourFields,
    store_prices: z.array(StorePriceValueSchema).meta({
      description:
        'Цены магазинов Korzinka из колонок с их кодами (`K097`, `РЦ K097`; со словом «без» — цена без акции). Пустая ячейка — цены магазина в строке нет (BE-2.17).',
    }),
    previous: z.object(ourFields).nullable().meta({
      description: 'Значения в активной версии; `null` — SKU в ней нет.',
    }),
  })
  .meta({
    id: 'BasketImportValues',
    description: 'Строка файла версии корзины после разбора.',
  });

export type BasketImportValues = z.infer<typeof BasketImportValuesSchema>;
export type BasketItemValues = z.infer<z.ZodObject<typeof ourFields>>;

/** Откуда период объёма продаж (Q-26). */
export enum SalesPeriodSource {
  Form = 'form',
  FileHeader = 'file_header',
}

export const SalesPeriodSchema = z
  .object({
    from: isoDate()
      .nullable()
      .meta({ description: 'Начало периода.', example: '2026-09-12' }),
    to: isoDate()
      .nullable()
      .meta({ description: 'Конец периода.', example: '2026-09-22' }),
    source: z.enum(SalesPeriodSource).nullable().meta({
      description:
        '`form` — из полей формы, `file_header` — из заголовка колонки объёма; `null` — не указан.',
      example: SalesPeriodSource.FileHeader,
    }),
    header: z.string().nullable().meta({
      description: 'Заголовок колонки объёма в файле.',
      example: 'Объём продаж 12.09 - 22.09',
    }),
  })
  .meta({
    id: 'SalesPeriod',
    description: 'Период объёма продаж версии (Q-26).',
  });

export const BasketImportDetailsSchema = z.object({
  valid_from: isoDate().meta({
    description: 'С какой даты действует версия.',
    example: '2026-12-07',
  }),
  sales_period: SalesPeriodSchema,
  base_version: BasketVersionRefSchema.nullable().meta({
    description:
      'Активная версия при проверке — с ней сравнение; `null` — у корзины ещё нет версий.',
  }),
  comparison: VersionComparisonSchema.meta({
    description:
      'Сравнение файла с активной версией (только строки без ошибок).',
  }),
  store_columns: z
    .array(
      z.object({
        code: z
          .string()
          .meta({ description: 'Код магазина Korzinka.', example: 'K097' }),
        letter: z
          .string()
          .meta({ description: 'Буква колонки в файле.', example: 'M' }),
        header: z.string().meta({
          description: 'Заголовок колонки в файле.',
          example: 'РЦ K097',
        }),
        kind: z.enum(StorePriceKind).meta({
          description: '`price` — цена магазина, `regular` — цена без акции.',
        }),
      }),
    )
    .meta({
      description:
        'Найденные колонки цен магазинов Korzinka. При применении цены из них заменяют перенесённые из прошлой версии.',
    }),
});

export type BasketImportDetails = z.infer<typeof BasketImportDetailsSchema>;

export const BasketImportResultSchema = z
  .object({
    version: BasketVersionRefSchema,
    superseded_version: BasketVersionRefSchema.nullable().meta({
      description:
        'Прежняя активная версия, ставшая `superseded`; `null` — её не было.',
    }),
    items_count: z
      .int()
      .min(0)
      .meta({ description: 'SKU в новой версии.', example: 99 }),
  })
  .meta({
    id: 'BasketImportResult',
    description: 'Итог применения: новая активная версия.',
  });

export type BasketImportResult = z.infer<typeof BasketImportResultSchema>;

export const BASKET_IMPORT_SPEC: ImportSpec<
  BasketImportValues,
  BasketImportDetails,
  BasketImportResult
> = {
  kind: ImportKind.BasketVersion,
  values: BasketImportValuesSchema,
  details: BasketImportDetailsSchema,
  result: BasketImportResultSchema,
};
