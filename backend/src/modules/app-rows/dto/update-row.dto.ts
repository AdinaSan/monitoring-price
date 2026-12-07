import { z } from 'zod';
import { RowAvailability } from '../../../common/enums';
import { APP_ROWS_IDS } from './app-rows.examples';
import {
  AnalogInputSchema,
  BazaarInputSchema,
  PromoInputSchema,
} from './row-details.dto';

/** Комментарий оператора к строке, символов. */
export const ROW_COMMENT_MAX_LENGTH = 1000;

/** Наличие, которое задаёт оператор: есть, нет в наличии, аналог (S4). */
export const EDITABLE_AVAILABILITY = [
  RowAvailability.InStock,
  RowAvailability.OutOfStock,
  RowAvailability.Analog,
] as const;

const price = (description: string) =>
  z
    .int()
    .positive()
    .nullable()
    .optional()
    .meta({ description, example: 14_500 });

export const RowIdParamSchema = z
  .uuid()
  .meta({ description: 'Id строки задания.', example: APP_ROWS_IDS.rowId });

export const UpdateRowRequestSchema = z
  .object({
    version: z.int().positive().meta({
      description:
        'Версия строки из `AppRow.version`. Устарела — 409 `ROW_VERSION_CONFLICT` с актуальной строкой.',
      example: 3,
    }),
    availability: z.enum(EDITABLE_AVAILABILITY).meta({
      description:
        '`in` — есть на полке (нужна `shelf_price` или `bazaar`); `oos` — нет в наличии (цены, аналог, базар и промо сбрасываются, строка не идёт в PI); `analog` — вместо нашего SKU аналог (нужны `analog` и `shelf_price`).',
      example: RowAvailability.InStock,
    }),
    shelf_price: price(
      'Цена на полке за упаковку, сум, целое > 0. Обязательна при `in`; при `oos` игнорируется.',
    ),
    regular_price: price(
      'Регулярная цена (без акции), сум, целое > 0, не меньше `shelf_price`. Необязательна; при `oos` игнорируется.',
    ),
    comment: z
      .string()
      .trim()
      .max(ROW_COMMENT_MAX_LENGTH)
      .nullable()
      .optional()
      .meta({
        description: `Комментарий оператора до ${ROW_COMMENT_MAX_LENGTH} символов. Не передан — без изменений; \`null\` или пустая строка — удалить.`,
        example: null,
      }),
    analog: AnalogInputSchema.nullable().optional(),
    bazaar: BazaarInputSchema.nullable().optional(),
    promo: PromoInputSchema.nullable().optional(),
  })
  .superRefine((body, ctx) => {
    if (body.availability === RowAvailability.OutOfStock) {
      return;
    }
    if (body.availability === RowAvailability.Analog && !body.analog) {
      ctx.addIssue({
        code: 'custom',
        path: ['analog'],
        message: 'analog is required when availability is "analog"',
      });
    }
    if (body.bazaar) {
      if (body.availability === RowAvailability.Analog) {
        ctx.addIssue({
          code: 'custom',
          path: ['bazaar'],
          message: 'bazaar range is not allowed for an analog',
        });
      }
      return;
    }
    if (body.shelf_price === undefined || body.shelf_price === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['shelf_price'],
        message:
          'shelf_price is required unless the row is out of stock or a bazaar range',
      });
      return;
    }
    if (
      body.regular_price !== undefined &&
      body.regular_price !== null &&
      body.regular_price < body.shelf_price
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['regular_price'],
        message: 'regular_price must be greater than or equal to shelf_price',
      });
    }
    const cardPrice = body.promo?.card_price;
    if (
      cardPrice !== undefined &&
      cardPrice !== null &&
      cardPrice > body.shelf_price
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['promo', 'card_price'],
        message: 'card_price must be less than or equal to shelf_price',
      });
    }
  })
  .meta({
    id: 'UpdateAppRowRequest',
    description:
      'Строка, введённая оператором. Пустая цена при «Есть» и регулярная ниже цены на полке — 422 `VALIDATION_FAILED` с ошибкой по полю.',
  });

export type UpdateRowRequest = z.infer<typeof UpdateRowRequestSchema>;
