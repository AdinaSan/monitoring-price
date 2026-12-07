import { z } from 'zod';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import {
  ImportIssueCode,
  ImportIssueSeverity,
} from '../issues/import-issue-code.enum';
import { describeIssueCodes } from '../issues/import-issue-messages';
import { IMPORT_EXAMPLE } from './import.examples';

export const ImportIssueSchema = z
  .object({
    severity: z.enum(ImportIssueSeverity).meta({
      description:
        '`error` — строка (или файл) не применится, пока не исправить; `warning` — применится, но проверьте.',
      example: ImportIssueSeverity.Error,
    }),
    code: z.enum(ImportIssueCode).meta({
      description: `Машиночитаемый код замечания. Текст админка берёт по коду на языке пользователя и подставляет \`{header}\` и \`params\`. Коды и шаблоны (RU / UZ / EN):\n${describeIssueCodes()}`,
      example: ImportIssueCode.SkuNotFound,
    }),
    column: z.string().nullable().meta({
      description:
        'Ключ колонки шаблона (`code`, `our_price`, `sales_volume`…); `null` — замечание ко всей строке или файлу.',
      example: 'sap_code',
    }),
    header: z.string().nullable().meta({
      description: 'Заголовок колонки, как он записан в файле.',
      example: 'Сап код',
    }),
    cell: z.string().nullable().meta({
      description: 'Адрес ячейки Excel; `null` — замечание не к ячейке.',
      example: 'B88',
    }),
    params: z
      .record(z.string(), z.union([z.string(), z.number(), z.null()]))
      .meta({
        description:
          'Параметры текста: `value` (исходное значение ячейки; для колонок закупа и объёма продаж не передаётся), `max`, `allowed`, `code`, `first_row`, `previous`, `current`, `change_percent`, `threshold_percent`, `date`, `from`, `to`…',
        example: { code: '101099999-00001' },
      }),
  })
  .meta({
    id: 'ImportIssue',
    description: 'Замечание к ячейке, строке или файлу.',
  });

export type ImportIssueDto = z.infer<typeof ImportIssueSchema>;

export const ImportCountsSchema = z
  .object({
    rows_total: z.int().min(0).meta({
      description: 'Строк с данными в файле (пустые строки не считаются).',
      example: 99,
    }),
    rows_with_errors: z.int().min(0).meta({
      description: 'Строк с ошибками. Больше 0 — применить нельзя.',
      example: 2,
    }),
    rows_with_warnings: z.int().min(0).meta({
      description: 'Строк с предупреждениями.',
      example: 5,
    }),
    errors_total: z
      .int()
      .min(0)
      .meta({ description: 'Всего ошибок.', example: 3 }),
    warnings_total: z.int().min(0).meta({
      description: 'Всего предупреждений, включая предупреждения файла.',
      example: 6,
    }),
    create: z.int().min(0).meta({
      description:
        'Строк «новое»: новый SKU в справочнике / SKU, которого нет в активной версии корзины.',
      example: 4,
    }),
    update: z
      .int()
      .min(0)
      .meta({ description: 'Строк «изменится».', example: 7 }),
    unchanged: z.int().min(0).meta({
      description: 'Строк «без изменений».',
      example: 86,
    }),
    invalid: z
      .int()
      .min(0)
      .meta({ description: 'Строк с ошибками.', example: 2 }),
  })
  .meta({ id: 'ImportCounts', description: 'Счётчики проверки файла.' });

export type ImportCounts = z.infer<typeof ImportCountsSchema>;

export const ImportColumnsSchema = z
  .object({
    mapped: z
      .array(
        z.object({
          key: z.string().meta({
            description: 'Ключ колонки шаблона.',
            example: 'sap_code',
          }),
          letter: z
            .string()
            .meta({ description: 'Колонка Excel.', example: 'B' }),
          header: z
            .string()
            .meta({ description: 'Заголовок в файле.', example: 'Сап код' }),
        }),
      )
      .meta({ description: 'Колонки шаблона, найденные в файле.' }),
    ignored: z
      .array(
        z.object({
          letter: z
            .string()
            .meta({ description: 'Колонка Excel.', example: 'M' }),
          header: z.string().meta({
            description: 'Заголовок в файле.',
            example: 'Конкурента X',
          }),
        }),
      )
      .meta({
        description:
          'Колонки файла не из шаблона (цены конкурентов, обороты, PI): не загружаются.',
      }),
    missing: z.array(z.string()).meta({
      description:
        'Необязательные колонки шаблона, которых нет в файле (значения будут пустыми).',
      example: [],
    }),
  })
  .meta({
    id: 'ImportColumns',
    description: 'Сопоставление колонок файла и шаблона.',
  });

export type ImportColumnsDto = z.infer<typeof ImportColumnsSchema>;

/** Что хранится в `import_sessions.summary`. */
export const StoredImportSummarySchema = z.object({
  header_row: z.int().positive(),
  counts: ImportCountsSchema,
  columns: ImportColumnsSchema,
  file_issues: z.array(ImportIssueSchema),
});

export type StoredImportSummary = z.infer<typeof StoredImportSummarySchema>;

/** Фильтр строк отчёта. */
export enum ImportRowFilter {
  All = 'all',
  Errors = 'errors',
  Warnings = 'warnings',
}

/** Строка отчёта по замечаниям: для подсветки. */
export enum ImportRowStatus {
  Ok = 'ok',
  Warning = 'warning',
  Error = 'error',
}

export const ImportSessionQuerySchema = PaginationQuerySchema.extend({
  filter: z.enum(ImportRowFilter).default(ImportRowFilter.All).meta({
    description:
      'Какие строки отчёта вернуть: `all` — все, `errors` — только с ошибками (вкладка «Ошибки»), `warnings` — с предупреждениями.',
    example: ImportRowFilter.Errors,
  }),
});

export type ImportSessionQuery = z.infer<typeof ImportSessionQuerySchema>;

export const ImportSessionIdParamSchema = z.uuid().meta({
  description: 'Id загрузки (из ответа `POST …/imports`).',
  example: IMPORT_EXAMPLE.id,
});
