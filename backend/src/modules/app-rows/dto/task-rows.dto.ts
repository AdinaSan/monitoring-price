import { z } from 'zod';
import { RowStatus } from '../../../common/enums';
import { APP_ROWS_IDS } from './app-rows.examples';
import { AppRowSchema } from './app-row.dto';
import { AppTaskSchema } from './app-task.dto';

const LIST_SEPARATOR = ',';
const ROW_STATUSES: ReadonlySet<string> = new Set(Object.values(RowStatus));
const isRowStatus = (value: string): value is RowStatus =>
  ROW_STATUSES.has(value);

/** Длина поискового запроса по названию, SAP-коду или EAN. */
export const ROWS_SEARCH_MAX_LENGTH = 100;

export const TaskIdParamSchema = z
  .uuid()
  .meta({ description: 'Id задания.', example: APP_ROWS_IDS.taskId });

export const TaskRowsQuerySchema = z.object({
  category_id: z.uuid().optional().meta({
    description: 'Только строки этой категории.',
    example: APP_ROWS_IDS.categoryId,
  }),
  status: z
    .string()
    .transform((value, ctx) => {
      const statuses = value.split(LIST_SEPARATOR).map((item) => item.trim());
      const valid = statuses.filter(isRowStatus);
      if (valid.length !== statuses.length) {
        ctx.addIssue({
          code: 'custom',
          message: `Expected statuses from: ${[...ROW_STATUSES].join(', ')}`,
        });
        return z.NEVER;
      }
      return [...new Set(valid)];
    })
    .optional()
    .meta({
      description:
        'Статусы строк через запятую: `not_marked`, `actual`, `entered`, `attention`, `rework`, `office_checked`. Не задан — все.',
      example: 'not_marked,attention',
    }),
  q: z
    .string()
    .trim()
    .min(1)
    .max(ROWS_SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description: `Поиск по названию, коду SAP или EAN (подстрока, без учёта регистра), до ${ROWS_SEARCH_MAX_LENGTH} символов. Пусто — пустой экран «Ничего не найдено».`,
      example: 'молоко',
    }),
});

export type TaskRowsQuery = z.infer<typeof TaskRowsQuerySchema>;

export const AppCategorySchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id категории.',
      example: APP_ROWS_IDS.categoryId,
    }),
    name: z.string().meta({
      description: 'Название на языке оператора (RU, если перевода нет).',
      example: 'Молочные продукты',
    }),
    total: z
      .int()
      .min(0)
      .meta({ description: 'Строк в категории.', example: 24 }),
    done: z.int().min(0).meta({
      description:
        'Отмечено (не `not_marked`) — для «Остальные N — актуальны».',
      example: 10,
    }),
  })
  .meta({ id: 'AppCategory', description: 'Категория задания со счётчиками.' });

export const TaskRowsResponseSchema = z
  .object({
    task: AppTaskSchema,
    categories: z.array(AppCategorySchema).meta({
      description:
        'Все категории задания (без учёта фильтров) по названию; SKU без категории в список не входят.',
    }),
    rows: z.array(AppRowSchema).meta({
      description:
        'Строки по фильтрам, в порядке состава корзины; без пагинации (до ~500).',
    }),
  })
  .meta({
    id: 'AppTaskRows',
    description: 'Строки задания для экрана «Список SKU».',
  });

export type TaskRowsResponse = z.infer<typeof TaskRowsResponseSchema>;
export type AppCategory = z.infer<typeof AppCategorySchema>;
