import { z } from 'zod';
import { RowStatus } from '../../../common/enums';
import { ReturnReason } from '../review.enums';

/** Комментарий офиса оператору, символов. */
export const REVIEW_COMMENT_MAX_LENGTH = 500;
/** Строк в одном «Принять выбранные». */
export const BULK_ACCEPT_MAX_ITEMS = 500;

const RowVersion = z.int().min(1).meta({
  description:
    'Версия строки, которую видел менеджер (`ReviewRow.version`). Устарела — 409 `ROW_VERSION_CONFLICT`, в `details.row` — актуальная строка (BE-5.04).',
  example: 3,
});
const TaskVersion = z.int().min(1).meta({
  description:
    'Версия маркета (`ReviewStore.version`). Устарела — 409 `CONFLICT` (`details.reason = task_version`): маркет уже изменил кто-то другой.',
  example: 7,
});
const Comment = z
  .string()
  .trim()
  .max(REVIEW_COMMENT_MAX_LENGTH)
  .nullable()
  .optional()
  .meta({
    description: `Комментарий оператору, до ${String(REVIEW_COMMENT_MAX_LENGTH)} символов; виден в истории строки.`,
    example: 'Цена на ценнике 32 900, проверьте фото.',
  });
const Price = (description: string) =>
  z
    .int()
    .positive()
    .nullable()
    .optional()
    .meta({ description, example: 32_900 });

export const AcceptRowSchema = z
  .object({
    version: RowVersion,
    shelf_price: Price(
      'Поправить цену на полке при принятии, сум; правка видна в истории (`edit`). Не передано — цена оператора.',
    ),
    regular_price: Price('Поправить регулярную цену, сум.'),
    comment: Comment,
  })
  .meta({ id: 'AcceptRowRequest' });

export type AcceptRow = z.infer<typeof AcceptRowSchema>;

export const ReturnRowSchema = z
  .object({
    version: RowVersion,
    reason: z.enum(ReturnReason).meta({
      description:
        'Причина: `photo` — переснять фото; `price` — уточнить цену; `analog` — уточнить аналог; `other` — другое (нужен `comment`).',
      example: ReturnReason.Price,
    }),
    comment: Comment,
  })
  .refine(
    (body) =>
      body.reason !== ReturnReason.Other ||
      (body.comment !== undefined &&
        body.comment !== null &&
        body.comment !== ''),
    { path: ['comment'], error: 'comment is required for reason other' },
  )
  .meta({ id: 'ReturnRowRequest' });

export type ReturnRow = z.infer<typeof ReturnRowSchema>;

export const ThanksRowSchema = z
  .object({ comment: Comment })
  .meta({ id: 'ThanksRowRequest' });

export type ThanksRow = z.infer<typeof ThanksRowSchema>;

export const BulkAcceptSchema = z
  .object({
    items: z
      .array(
        z.object({
          row_id: z.uuid().meta({
            description: 'Строка.',
            example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
          }),
          version: RowVersion,
        }),
      )
      .min(1)
      .max(BULK_ACCEPT_MAX_ITEMS)
      .meta({
        description: `Выбранные строки, до ${String(BULK_ACCEPT_MAX_ITEMS)}; можно из разных маркетов.`,
      }),
  })
  .meta({ id: 'BulkAcceptRequest' });

export type BulkAccept = z.infer<typeof BulkAcceptSchema>;

export const TaskVersionSchema = z
  .object({
    version: TaskVersion,
    accept_not_marked: z.boolean().optional().meta({
      description:
        'Согласие офиса передать или утвердить маркет, в котором оператор отметил не все SKU: неотмеченные не войдут в индекс и выгрузку. Нужно, только когда такие строки есть (`rows.not_marked > 0`); без него — 409 `CONFLICT` (`details.reason = rows_not_marked`, `details.not_marked` — сколько строк).',
      example: true,
    }),
  })
  .meta({ id: 'ReviewTaskVersionRequest' });

export type TaskVersionRequest = z.infer<typeof TaskVersionSchema>;

export const ReviewRowStateSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Строка.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    task_id: z.uuid().meta({
      description: 'Маркет в волне.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    status: z.enum(RowStatus).meta({
      description: 'Статус после действия.',
      example: RowStatus.OfficeChecked,
    }),
    version: z.int().meta({ description: 'Новая версия строки.', example: 4 }),
    shelf_price: z
      .int()
      .nullable()
      .meta({ description: 'Цена на полке, сум.', example: 32_900 }),
    regular_price: z
      .int()
      .nullable()
      .meta({ description: 'Регулярная цена, сум.', example: null }),
    reviewed_at: z.iso.datetime({ offset: true }).nullable().meta({
      description: 'Когда офис принял строку; null — не принята.',
      example: '2026-12-16T09:12:00.000+05:00',
    }),
  })
  .meta({ id: 'ReviewRowState', description: 'Строка после действия офиса.' });

export type ReviewRowState = z.infer<typeof ReviewRowStateSchema>;

export enum BulkItemOutcome {
  Accepted = 'accepted',
  /** Версия устарела — строку изменил кто-то другой (в `row` — актуальная). */
  Conflict = 'conflict',
  /** Принять нельзя: маркет передан/утверждён, строка не отмечена, нет строки или чужой регион. */
  Skipped = 'skipped',
}

export const BulkAcceptResultSchema = z
  .object({
    results: z
      .array(
        z.object({
          row_id: z.uuid().meta({
            description: 'Строка из запроса.',
            example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
          }),
          outcome: z.enum(BulkItemOutcome).meta({
            description:
              '`accepted` — принята; `conflict` — версия устарела; `skipped` — принять нельзя.',
            example: BulkItemOutcome.Accepted,
          }),
          reason: z.string().nullable().meta({
            description:
              'Для `skipped`: `market_sent_to_approval`, `market_approved`, `row_not_marked`, `not_found`, `region_not_allowed`.',
            example: null,
          }),
          row: ReviewRowStateSchema.nullable().meta({
            description:
              'Строка после действия или актуальная при конфликте; null — нет строки.',
          }),
        }),
      )
      .meta({ description: 'Итог по каждой строке, в порядке запроса.' }),
  })
  .meta({ id: 'BulkAcceptResult' });

export type BulkAcceptResult = z.infer<typeof BulkAcceptResultSchema>;
