import { z } from 'zod';
import { xlsxUploadForm } from '../../imports/upload/xlsx-upload-form';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import {
  BasketImportDetailsSchema,
  BasketImportResultSchema,
  BasketImportValuesSchema,
} from '../import/basket-import.kind';
import { VERSION_EXAMPLE } from './basket-versions.examples';

const isoDate = () => z.iso.date();

/** Текстовые поля формы загрузки (multipart вместе с файлом). */
export const BasketImportFormSchema = xlsxUploadForm({
  valid_from: isoDate().optional().meta({
    description:
      'С какой даты действует версия; по умолчанию — сегодня (Asia/Tashkent). Справочно: в волну версия попадает со следующей волны.',
    example: '2026-12-07',
  }),
  sales_period_from: isoDate().optional().meta({
    description:
      'Начало периода объёма продаж. Не задано — из заголовка колонки объёма («Объём продаж 12.09 - 22.09»), если он там есть (Q-26).',
    example: '2026-11-24',
  }),
  sales_period_to: isoDate().optional().meta({
    description:
      'Конец периода объёма продаж; задаётся вместе с началом, не раньше его.',
    example: '2026-12-03',
  }),
})
  .refine(
    (form) =>
      (form.sales_period_from === undefined) ===
      (form.sales_period_to === undefined),
    {
      error: 'sales_period_from и sales_period_to задаются только вместе',
      path: ['sales_period_to'],
    },
  )
  .refine(
    (form) =>
      form.sales_period_from === undefined ||
      form.sales_period_to === undefined ||
      form.sales_period_from <= form.sales_period_to,
    {
      error: 'sales_period_to не раньше sales_period_from',
      path: ['sales_period_to'],
    },
  );

export type BasketImportForm = z.infer<typeof BasketImportFormSchema>;

export const BasketImportRowSchema = importRowSchema(
  BasketImportValuesSchema,
  'BasketImportRow',
);

export const BasketImportSessionSchema = importSessionSchema(
  BasketImportRowSchema,
  {
    basket_id: z
      .uuid()
      .meta({ description: 'Id корзины.', example: VERSION_EXAMPLE.basketId }),
    ...BasketImportDetailsSchema.shape,
    result: BasketImportResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'BasketImportSession',
  'Загрузка версии корзины: проверка файла, отчёт по строкам и сравнение с активной версией.',
);

export type BasketImportSession = z.infer<typeof BasketImportSessionSchema>;
