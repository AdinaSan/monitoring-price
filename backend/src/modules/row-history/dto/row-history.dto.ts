import { z } from 'zod';
import {
  ChangeSource,
  PackUnit,
  RowAvailability,
  RowEventAction,
  RowStatus,
  RowWarning,
  UserRole,
} from '../../../common/enums';
import { ROW_HISTORY_EXAMPLE } from './row-history.examples';

const price = (description: string) =>
  z.int().positive().nullable().meta({ description, example: 14_500 });

export const RowSnapshotSchema = z
  .object({
    status: z.enum(RowStatus).meta({
      description: 'Статус строки.',
      example: RowStatus.Entered,
    }),
    availability: z.enum(RowAvailability).nullable().meta({
      description: 'Наличие: `in`, `oos`, `analog`; `null` — не отмечено.',
      example: RowAvailability.InStock,
    }),
    shelf_price: price('Цена на полке за упаковку, сум (целое).'),
    regular_price: price('Регулярная цена (без акции) за упаковку, сум.'),
    is_promo: z.boolean().meta({
      description: 'Промо: цена на полке ниже регулярной.',
      example: false,
    }),
    comment: z.string().nullable().meta({
      description: 'Комментарий оператора.',
      example: null,
    }),
    warnings: z.array(z.enum(RowWarning)).meta({
      description:
        'Предупреждения: `price_deviation`, `extra_zero`, `our_price_gap`.',
      example: [],
    }),
    analog_brand: z
      .string()
      .nullable()
      .meta({ example: null, description: 'Бренд аналога.' }),
    analog_description: z
      .string()
      .nullable()
      .meta({ example: null, description: 'Описание аналога.' }),
    analog_pack_qty: z
      .number()
      .nullable()
      .meta({ example: null, description: 'Фасовка аналога.' }),
    analog_pack_unit: z
      .enum(PackUnit)
      .nullable()
      .meta({ description: 'Единица фасовки аналога.' }),
    price_per_our_pack: z.number().nullable().meta({
      example: null,
      description: 'Цена аналога в пересчёте на нашу фасовку, сум.',
    }),
    is_bazaar_range: z
      .boolean()
      .meta({ example: false, description: 'Цена базара диапазоном.' }),
    bazaar_min_price: z
      .number()
      .nullable()
      .meta({ example: null, description: 'Мин. цена базара, сум.' }),
    bazaar_max_price: z
      .number()
      .nullable()
      .meta({ example: null, description: 'Макс. цена базара, сум.' }),
    bazaar_avg_price: z
      .number()
      .nullable()
      .meta({ example: null, description: 'Средняя базара, сум.' }),
    promo_type_id: z
      .uuid()
      .nullable()
      .meta({ example: null, description: 'Механика промо.' }),
    promo_discount_percent: z
      .number()
      .nullable()
      .meta({ example: null, description: 'Скидка, %.' }),
    promo_until: z
      .string()
      .nullable()
      .meta({ example: null, description: '«Акция до» (YYYY-MM-DD).' }),
    promo_note: z
      .string()
      .nullable()
      .meta({ example: null, description: 'Заметка к акции.' }),
    card_price: z
      .int()
      .nullable()
      .meta({ example: null, description: 'Цена по карте, сум.' }),
  })
  .partial()
  .meta({
    id: 'RowSnapshot',
    description:
      'Изменившиеся поля строки (snake_case). В `old_value` — значения до изменения, в `new_value` — после; поля, которые не менялись, отсутствуют.',
  });

export const RowEventSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id события.',
      example: ROW_HISTORY_EXAMPLE.eventId,
    }),
    created_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда.',
      example: '2026-12-14T06:12:45.000Z',
    }),
    action: z.enum(RowEventAction).meta({
      description:
        'Что сделано: `enter` — оператор внёс/изменил строку; `actual` — «Актуально» (цена = прошлой); `accept` — офис принял; `edit` — офис поправил цену; `return` — вернул на доработку; `thanks` — благодарность.',
      example: RowEventAction.Enter,
    }),
    source: z.enum(ChangeSource).meta({
      description:
        'Откуда: `mini_app`, `admin`, `offline_sync` (досылка из офлайн-очереди), `system`.',
      example: ChangeSource.MiniApp,
    }),
    actor: z
      .object({
        id: z.uuid().meta({
          description: 'Id пользователя.',
          example: ROW_HISTORY_EXAMPLE.actorId,
        }),
        full_name: z.string().meta({
          description: 'ФИО.',
          example: 'Шахзод Рахимов',
        }),
        role: z.enum(UserRole).meta({
          description: 'Роль.',
          example: UserRole.Operator,
        }),
      })
      .nullable()
      .meta({ description: 'Кто; `null` — система.' }),
    old_value: RowSnapshotSchema.nullable().meta({
      description: 'Было (только изменившиеся поля); `null` — нет данных.',
    }),
    new_value: RowSnapshotSchema.nullable().meta({
      description: 'Стало (только изменившиеся поля); `null` — нет данных.',
    }),
    comment: z.string().nullable().meta({
      description: 'Причина возврата, комментарий к правке или благодарности.',
      example: null,
    }),
    reason: z.string().nullable().meta({
      description:
        'У `return` — причина кодом: `photo` — переснять фото, `price` — уточнить цену, `analog` — уточнить аналог, `other` — другое (см. `comment`); у остальных — null.',
      example: null,
    }),
    row_version: z.int().positive().meta({
      description: 'Версия строки после изменения.',
      example: 2,
    }),
  })
  .meta({ id: 'RowEvent', description: 'Событие истории строки.' });

export type RowEvent = z.infer<typeof RowEventSchema>;

export const RowHistorySchema = z
  .object({
    row_id: z.uuid().meta({
      description: 'Id строки задания.',
      example: ROW_HISTORY_EXAMPLE.rowId,
    }),
    items: z.array(RowEventSchema).meta({
      description: 'События от старых к новым.',
    }),
  })
  .meta({
    id: 'RowHistory',
    description: 'История строки: кто, когда, что было и что стало.',
  });

export type RowHistory = z.infer<typeof RowHistorySchema>;

export const RowIdParamSchema = z.uuid().meta({
  description: 'Id строки задания.',
  example: ROW_HISTORY_EXAMPLE.rowId,
});
