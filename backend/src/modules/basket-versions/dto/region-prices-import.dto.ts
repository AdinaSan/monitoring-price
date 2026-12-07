import { z } from 'zod';
import { xlsxUploadForm } from '../../imports/upload/xlsx-upload-form';

export const RegionPricesFormSchema = xlsxUploadForm({
  our_store_id: z.uuid().meta({
    description:
      'Магазин Korzinka, чьи цены в файле (обычно опорный магазин региона, `PUT /admin/baskets/{id}/region-stores/{regionId}`).',
    example: '0194a1b2-0000-7000-8000-0000000000e1',
  }),
}).meta({ id: 'RegionPricesForm' });

export type RegionPricesForm = z.infer<typeof RegionPricesFormSchema>;

export enum RegionPriceSkipReason {
  /** SKU нет в этой версии корзины. */
  NotInVersion = 'not_in_version',
}

export const RegionPricesResultSchema = z
  .object({
    our_store: z.object({
      id: z.uuid(),
      code: z.string().meta({ example: 'K215' }),
    }),
    updated: z.int().min(0).meta({
      description: 'Записано цен (новые и заменённые).',
      example: 98,
    }),
    skipped: z
      .array(
        z.object({
          row: z.int().meta({ description: 'Строка файла.', example: 41 }),
          code: z.string().meta({ example: '101010102-00099' }),
          reason: z.enum(RegionPriceSkipReason).meta({
            description: '`not_in_version` — SKU нет в версии корзины.',
          }),
        }),
      )
      .meta({ description: 'Строки, которые не записаны.' }),
  })
  .meta({ id: 'RegionPricesResult' });

export type RegionPricesResult = z.infer<typeof RegionPricesResultSchema>;
