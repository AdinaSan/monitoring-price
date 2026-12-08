import { z } from 'zod';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import { xlsxUploadForm } from '../../imports/upload/xlsx-upload-form';
import {
  HistoryDetailsSchema,
  HistoryResultSchema,
  HistoryRowValuesSchema,
} from '../history-import.kind';

/** Поля формы загрузки прошлой волны (multipart вместе с файлом). */
export const HistoryImportFormSchema = xlsxUploadForm({
  basket_id: z.uuid().meta({
    description: 'Корзина прошлой волны (KVI, SKVI, First Price).',
    example: '0194a1b2-0000-7000-8000-0000000000b1',
  }),
  region_id: z.uuid().meta({
    description:
      'Регион, к которому относятся цены файла (только из своих регионов).',
    example: '0194a1b2-0000-7000-8000-0000000000d1',
  }),
  wave_date: z.iso.date().meta({
    description:
      'Дата старта прошлой волны, `YYYY-MM-DD`, не позже сегодняшней. Номер волны — её ISO-неделя (Q-07).',
    example: '2026-11-02',
  }),
}).meta({ id: 'HistoryImportForm' });

export type HistoryImportForm = z.infer<typeof HistoryImportFormSchema>;

export const HistoryImportRowSchema = importRowSchema(
  HistoryRowValuesSchema,
  'HistoryImportRow',
);

export const HistoryImportSessionSchema = importSessionSchema(
  HistoryImportRowSchema,
  {
    ...HistoryDetailsSchema.shape,
    result: HistoryResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'HistoryImportSession',
  'Загрузка прошлой волны из Excel: сводка, блоки конкурентов и отчёт по строкам.',
);

export type HistoryImportSession = z.infer<typeof HistoryImportSessionSchema>;
