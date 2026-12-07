import type { z } from 'zod';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import {
  SkuImportResultSchema,
  SkuImportValuesSchema,
} from '../sku-import.kind';

export const SkuImportRowSchema = importRowSchema(
  SkuImportValuesSchema,
  'SkuImportRow',
);

export const SkuImportSessionSchema = importSessionSchema(
  SkuImportRowSchema,
  {
    result: SkuImportResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'SkuImportSession',
  'Загрузка справочника SKU: сводка проверки файла и отчёт по строкам (что создастся, изменится, что с ошибками).',
);

export type SkuImportSession = z.infer<typeof SkuImportSessionSchema>;
