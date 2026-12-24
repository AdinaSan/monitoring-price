import { z } from 'zod';
import { PaginationMetaSchema } from '../../../common/dto/pagination.dto';
import {
  ImportKind,
  ImportRowAction,
  ImportStatus,
} from '../../../common/enums';
import {
  ImportColumnsSchema,
  ImportCountsSchema,
  ImportIssueSchema,
  ImportRowFilter,
  ImportRowStatus,
} from './import-session.dto';
import { IMPORT_EXAMPLE } from './import.examples';

const datetime = () => z.iso.datetime({ offset: true });

/** Строка отчёта с полями вида загрузки `values`. */
export function importRowSchema<V extends z.ZodType>(values: V, id: string) {
  return z
    .object({
      row_number: z.int().positive().meta({
        description: 'Номер строки на листе Excel — как видит пользователь.',
        example: 88,
      }),
      key: z.string().nullable().meta({
        description:
          'Код SAP строки, в загрузке конкурентов — название маркета; `null` — ячейка пуста.',
        example: '101010102-00005',
      }),
      action: z.enum(ImportRowAction).meta({
        description:
          'Что произойдёт при применении: `create` — новое, `update` — изменится, `unchanged` — без изменений, `invalid` — есть ошибки.',
        example: ImportRowAction.Update,
      }),
      status: z.enum(ImportRowStatus).meta({
        description:
          '`error` — есть ошибки, `warning` — только предупреждения, `ok` — замечаний нет.',
        example: ImportRowStatus.Ok,
      }),
      issues: z.array(ImportIssueSchema).meta({
        description:
          'Ошибки и предупреждения строки по колонкам, в порядке колонок.',
      }),
      values,
    })
    .meta({ id, description: 'Строка отчёта проверки файла.' });
}

/** Общие поля сессии загрузки + поля вида загрузки. */
export function importSessionSchema<
  R extends z.ZodType,
  E extends z.ZodRawShape,
>(row: R, extra: E, id: string, description: string) {
  return z
    .object({
      id: z
        .uuid()
        .meta({ description: 'Id загрузки.', example: IMPORT_EXAMPLE.id }),
      kind: z.enum(ImportKind).meta({
        description:
          '`sku_catalog` — справочник SKU, `basket_version` — версия корзины, `history_wave` — прошлая волна из Excel, `competitors` — конкуренты и маркеты, `sku_pricing` — «Цены и продажи».',
        example: ImportKind.BasketVersion,
      }),
      status: z.enum(ImportStatus).meta({
        description:
          '`draft` — проверено, ждёт решения; `applied` — применено. Отменённая и просроченная загрузки отвечают 410.',
        example: ImportStatus.Draft,
      }),
      can_apply: z.boolean().meta({
        description:
          '`true` — статус `draft` и ошибок нет: кнопка «Применить» активна.',
        example: false,
      }),
      file_name: z
        .string()
        .meta({ description: 'Имя файла.', example: 'KVI 04.11.2026.xlsx' }),
      file_size: z
        .int()
        .min(0)
        .meta({ description: 'Размер файла, байт.', example: 48213 }),
      sheet_name: z.string().meta({
        description: 'Лист, с которого взяты данные.',
        example: 'KVI',
      }),
      header_row: z.int().positive().meta({
        description: 'Номер строки заголовка на листе.',
        example: 1,
      }),
      counts: ImportCountsSchema,
      columns: ImportColumnsSchema,
      file_issues: z.array(ImportIssueSchema).meta({
        description:
          'Предупреждения ко всему файлу: нет необязательной колонки, период продаж из заголовка или не указан.',
      }),
      created_at: datetime().meta({
        description: 'Когда загружен.',
        example: IMPORT_EXAMPLE.createdAt,
      }),
      expires_at: datetime().meta({
        description:
          'До какого момента можно применить (24 ч от загрузки). Позже — 410 `IMPORT_EXPIRED`, отчёт по строкам удаляется.',
        example: IMPORT_EXAMPLE.expiresAt,
      }),
      applied_at: datetime().nullable().meta({
        description: 'Когда применён; `null` — не применён.',
        example: null,
      }),
      ...extra,
      rows: z
        .object({
          filter: z.enum(ImportRowFilter).meta({
            description: 'Применённый фильтр строк.',
            example: ImportRowFilter.All,
          }),
          items: z
            .array(row)
            .meta({ description: 'Строки отчёта текущей страницы.' }),
          meta: PaginationMetaSchema,
        })
        .meta({
          description:
            'Отчёт по строкам, постранично (query `page`, `page_size`, `filter`).',
        }),
    })
    .meta({ id, description });
}
