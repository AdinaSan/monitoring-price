import { z } from 'zod';
import {
  importRowSchema,
  importSessionSchema,
} from '../../imports/dto/import-session.schemas';
import {
  SkuImportResultSchema,
  SkuSetChangeSchema,
  SkuImportValuesSchema,
} from '../sku-import.kind';

export const SkuImportRowSchema = importRowSchema(
  SkuImportValuesSchema,
  'SkuImportRow',
);

export const SkuImportSessionSchema = importSessionSchema(
  SkuImportRowSchema,
  {
    set_changes: z.array(SkuSetChangeSchema).nullable().meta({
      description:
        'Как изменятся наборы SKU при применении — по строке на каждый набор (KVI, SKVI, TOP, First Price); считаются только строки без ошибок. Состав регулярных корзин изменится со следующего сбора. `null` — колонки «Набор» в файле нет: наборы не меняются.',
    }),
    result: SkuImportResultSchema.nullable().meta({
      description: 'Итог применения; `null` — ещё не применена.',
    }),
  },
  'SkuImportSession',
  'Загрузка справочника SKU: сводка проверки файла и отчёт по строкам (что создастся, изменится, что с ошибками).',
);

export type SkuImportSession = z.infer<typeof SkuImportSessionSchema>;
