import { z } from 'zod';
import { ImportKind } from '../../common/enums';
import { commercialField } from '../../common/security/commercial-fields';
import type { ImportSpec } from '../imports/import-spec';

const EXAMPLE_CHAIN = '0194a1b2-0000-7000-8000-0000000000c1';

export const HistoryRowValuesSchema = z
  .object({
    sku_id: z.uuid().nullable().meta({
      description:
        'SKU справочника по коду SAP; `null` — кода нет в справочнике, строка не загрузится.',
      example: '0194a1b2-0000-7000-8000-0000000000a1',
    }),
    our_price: z.number().nullable().meta({
      description: 'Розничная цена Korzinka в той волне, сум.',
      example: 4790,
    }),
    sales_volume: commercialField(
      z.number().nullable(),
      'Объём продаж SKU — вес в PI той волны (шт или кг).',
      70452,
    ),
    prices: z
      .array(
        z.object({
          chain_id: z.uuid().meta({
            description: 'Сеть, сопоставленная с блоком конкурента.',
            example: EXAMPLE_CHAIN,
          }),
          price: z.number().nullable().meta({
            description:
              'Цена конкурента, сум; `null` — товара не было («Товар отсутствует», 0 или пусто).',
            example: 4900,
          }),
        }),
      )
      .meta({ description: 'Цены конкурентов строки по блокам файла.' }),
  })
  .meta({ id: 'HistoryImportValues', description: 'Разобранная строка.' });

export type HistoryRowValues = z.infer<typeof HistoryRowValuesSchema>;

const Block = {
  name: z.string().meta({
    description: 'Название конкурента в файле.',
    example: 'Havas',
  }),
  letter: z.string().meta({
    description: 'Колонка цены («Розн цена») в файле.',
    example: 'M',
  }),
};

export const HistoryDetailsSchema = z.object({
  basket_id: z.uuid().meta({
    description: 'Корзина прошлой волны.',
    example: '0194a1b2-0000-7000-8000-0000000000b1',
  }),
  region_id: z.uuid().meta({
    description: 'Регион, к которому относятся цены файла.',
    example: '0194a1b2-0000-7000-8000-0000000000d1',
  }),
  wave_date: z.iso.date().meta({
    description: 'Дата старта прошлой волны.',
    example: '2026-11-02',
  }),
  iso_year: z.int().meta({
    description: 'ISO-год недели даты волны.',
    example: 2026,
  }),
  number: z.int().meta({
    description: 'Номер волны — ISO-неделя даты (Q-07).',
    example: 45,
  }),
  competitors: z
    .array(
      z.object({
        chain_id: z.uuid().meta({
          description: 'Сеть справочника.',
          example: EXAMPLE_CHAIN,
        }),
        ...Block,
      }),
    )
    .meta({ description: 'Блоки конкурентов, найденные среди сетей.' }),
  unknown_competitors: z.array(z.object(Block)).meta({
    description:
      'Блоки, названия которых нет среди сетей: их цены не загрузятся (заведите сеть или поправьте название в файле).',
  }),
});

export type HistoryDetails = z.infer<typeof HistoryDetailsSchema>;

export const HistoryResultSchema = z
  .object({
    history_wave_id: z.uuid().meta({
      description: 'Созданная прошлая волна.',
      example: '0194a1b2-0000-7000-8000-0000000000f1',
    }),
    skus: z.int().min(0).meta({
      description: 'Загружено SKU.',
      example: 101,
    }),
    prices_found: z.int().min(0).meta({
      description: 'Цен конкурентов с товаром в наличии.',
      example: 180,
    }),
    prices_total: z.int().min(0).meta({
      description: 'Всего пар «SKU × конкурент» (найдено и нет).',
      example: 202,
    }),
  })
  .meta({ id: 'HistoryImportResult', description: 'Итог применения.' });

export type HistoryResult = z.infer<typeof HistoryResultSchema>;

/** Загрузка прошлой волны из Excel (BE-11.04). */
export const HISTORY_IMPORT: ImportSpec<
  HistoryRowValues,
  HistoryDetails,
  HistoryResult
> = {
  kind: ImportKind.HistoryWave,
  values: HistoryRowValuesSchema,
  details: HistoryDetailsSchema,
  result: HistoryResultSchema,
};
