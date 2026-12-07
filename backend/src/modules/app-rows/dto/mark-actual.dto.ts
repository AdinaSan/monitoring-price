import { z } from 'zod';
import { RowStatus } from '../../../common/enums';
import { APP_ROWS_IDS } from './app-rows.examples';

/** Сколько строк можно отметить «Актуально» одним запросом по списку id. */
export const ACTUAL_ROW_IDS_MAX = 500;

/** Почему строка пропущена при «Актуально». */
export enum ActualSkipReason {
  NoPreviousPrice = 'no_previous_price',
  OfficeChecked = 'office_checked',
  NotFound = 'not_found',
}

const taskId = z.uuid().meta({
  description: 'Задание, взятое оператором.',
  example: APP_ROWS_IDS.taskId,
});

export const MarkActualByIdsSchema = z
  .object({
    task_id: taskId,
    row_ids: z
      .array(z.uuid())
      .min(1)
      .max(ACTUAL_ROW_IDS_MAX)
      .meta({
        description: `Строки задания (1–${ACTUAL_ROW_IDS_MAX}): «✓ Актуально» в строке или выбранные.`,
        example: [APP_ROWS_IDS.rowId],
      }),
  })
  .strict()
  .meta({
    id: 'MarkActualByIds',
    description: '«Актуально» для перечисленных строк.',
  });

export const MarkActualByCategorySchema = z
  .object({
    task_id: taskId,
    category_id: z.uuid().meta({
      description: 'Категория: «Остальные N в категории — актуальны».',
      example: APP_ROWS_IDS.categoryId,
    }),
    only_not_marked: z.boolean().default(true).meta({
      description:
        '`true` (по умолчанию) — только «Не отмечено»; `false` — все строки категории, кроме «Проверено офисом» (внесённые цены заменятся прошлыми).',
      example: true,
    }),
  })
  .strict()
  .meta({
    id: 'MarkActualByCategory',
    description: '«Актуально» для строк категории.',
  });

export const MarkActualRequestSchema = z
  .union([MarkActualByIdsSchema, MarkActualByCategorySchema])
  .meta({
    id: 'MarkActualRequest',
    description: 'Либо `row_ids`, либо `category_id` (+ `only_not_marked`).',
  });

export type MarkActualRequest = z.infer<typeof MarkActualRequestSchema>;

export const MarkActualResultSchema = z
  .object({
    updated: z
      .array(
        z.object({
          id: z
            .uuid()
            .meta({ description: 'Строка.', example: APP_ROWS_IDS.rowId }),
          status: z.enum([RowStatus.Actual]).meta({
            description: 'Всегда `actual`.',
            example: RowStatus.Actual,
          }),
          version: z
            .int()
            .positive()
            .meta({ description: 'Новая версия.', example: 4 }),
        }),
      )
      .meta({
        description:
          'Отмечены «Актуально»: цены = прошлым, без предупреждений.',
      }),
    skipped: z
      .array(
        z.object({
          id: z
            .uuid()
            .meta({ description: 'Строка.', example: APP_ROWS_IDS.rowId }),
          reason: z.enum(ActualSkipReason).meta({
            description:
              '`no_previous_price` — прошлой цены нет (внесите цену); `office_checked` — проверено офисом; `not_found` — нет такой строки в задании.',
            example: ActualSkipReason.NoPreviousPrice,
          }),
        }),
      )
      .meta({ description: 'Пропущенные строки с причиной.' }),
  })
  .meta({ id: 'MarkActualResult', description: 'Итог «Актуально».' });

export type MarkActualResult = z.infer<typeof MarkActualResultSchema>;
