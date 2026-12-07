import { z } from 'zod';
import {
  PackUnit,
  RowAvailability,
  RowStatus,
  RowWarning,
} from '../../../common/enums';
import { ReturnReason } from '../../review/review.enums';
import { APP_ROW_EXAMPLE, OFFICE_FEEDBACK_EXAMPLE } from './app-rows.examples';
import { ROW_DETAILS_VIEW_FIELDS } from './row-details-view.dto';

const E = APP_ROW_EXAMPLE;
const priceSum = (description: string, example: number | null) =>
  z.int().positive().nullable().meta({ description, example });

export const RowStatusSchema = z.enum(RowStatus).meta({
  description:
    'Статус строки (ТЗ §7): `not_marked` — не отмечено; `actual` — «Актуально» (цена = прошлой); `entered` — внесено; `attention` — внесено с предупреждением; `rework` — офис вернул на доработку; `office_checked` — проверено офисом (оператор не меняет).',
  example: RowStatus.Entered,
});

export const AppRowSkuSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id SKU.', example: E.sku.id }),
    code: z.string().meta({
      description: 'Код SAP (`101010102-00005`) или ручной `M-000001`.',
      example: E.sku.code,
    }),
    name: z.string().meta({ description: 'Название.', example: E.sku.name }),
    pack: z
      .object({
        qty: z.number().positive().meta({
          description: 'Количество в единицах `unit` (1.5 л, 900 г).',
          example: E.sku.pack.qty,
        }),
        unit: z.enum(PackUnit).meta({
          description: 'Единица: `g`, `kg`, `ml`, `l`, `pcs`.',
          example: E.sku.pack.unit,
        }),
      })
      .nullable()
      .meta({ description: 'Фасовка; `null` — не указана.' }),
    spec: z.string().nullable().meta({
      description: '«Что искать» — спецификация от КМ (ТЗ §4); `null` — нет.',
      example: E.sku.spec,
    }),
    ean: z.string().nullable().meta({
      description: 'Заводской штрихкод EAN; `null` — не указан.',
      example: E.sku.ean,
    }),
  })
  .meta({ id: 'AppRowSku', description: 'SKU строки.' });

export const AppRowSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id строки задания.', example: E.id }),
    version: z.int().positive().meta({
      description:
        'Версия для оптимистической блокировки: передайте в `PATCH /rows/{id}`; каждое изменение +1.',
      example: E.version,
    }),
    category_id: z.uuid().nullable().meta({
      description:
        'Категория SKU (фильтр и группировка); `null` — у SKU в справочнике не задана категория.',
      example: E.category_id,
    }),
    sku: AppRowSkuSchema,
    status: RowStatusSchema,
    availability: z.enum(RowAvailability).nullable().meta({
      description:
        'Наличие: `in` — есть, `oos` — нет в наличии, `analog` — аналог (с S4); `null` — не отмечено.',
      example: E.availability,
    }),
    shelf_price: priceSum(
      'Цена на полке за упаковку (с акцией, если есть), сум, целое; `null` — не указана.',
      E.shelf_price,
    ),
    regular_price: priceSum(
      'Регулярная цена (без акции), сум, целое; `null` — не указана.',
      E.regular_price,
    ),
    is_promo: z.boolean().meta({
      description:
        'Промо: цена на полке ниже регулярной (определяется сервером).',
      example: E.is_promo,
    }),
    comment: z.string().nullable().meta({
      description: 'Комментарий оператора.',
      example: E.comment,
    }),
    warnings: z.array(z.enum(RowWarning)).meta({
      description:
        'Предупреждения: `price_deviation` — отличие от прошлой цены больше порога (параметр, 30%); `extra_zero` — цена в 2 раза (параметр) и более выше или ниже прошлой; `our_price_gap` — цена (для аналога — за нашу фасовку) в 2 раза (тот же параметр) и более выше или ниже цены Korzinka для этого маркета; сама цена Korzinka оператору не отдаётся.',
      example: E.warnings,
    }),
    photo_requested: z.boolean().meta({
      description:
        'Есть предупреждение — попросите фото ценника (загрузка фото — S4). Сохранение не блокируется.',
      example: E.photo_requested,
    }),
    previous: z
      .object({
        shelf_price: z.int().positive().meta({
          description: 'Прошлая цена на полке, сум.',
          example: E.previous.shelf_price,
        }),
        regular_price: priceSum(
          'Прошлая регулярная цена, сум; `null` — не было.',
          E.previous.regular_price,
        ),
        collected_at: z.iso.datetime({ offset: true }).meta({
          description: 'Когда прошлая цена собрана.',
          example: E.previous.collected_at,
        }),
      })
      .nullable()
      .meta({
        description:
          'Прошлая цена этого SKU в этом маркете: последняя строка «Есть» из более ранней волны, утверждённой (маркет «Утверждено») или принятой офисом («Проверено офисом»). `null` — не было; тогда «Актуально» недоступно.',
      }),
    office_comment: z.string().nullable().meta({
      description:
        'Причина возврата «На доработке» (только в статусе `rework`).',
      example: E.office_comment,
    }),
    office_return_reason: z.enum(ReturnReason).nullable().meta({
      description:
        'Код причины последнего возврата офисом (только в статусе `rework`): `photo` — переснять фото, `price` — уточнить цену, `analog` — проверить аналог, `other` — другое (тогда смысл — в `office_comment`). Подпись по коду — на стороне клиента (RU/UZ/EN). `null` — не `rework` или у возврата нет кода.',
      example: OFFICE_FEEDBACK_EXAMPLE.return_reason,
    }),
    office_comment_author: z.string().nullable().meta({
      description:
        'Кто из офиса вернул строку на доработку (ФИО сотрудника; только в статусе `rework`); `null` — не `rework` или сотрудник неизвестен.',
      example: OFFICE_FEEDBACK_EXAMPLE.author,
    }),
    office_comment_at: z.iso.datetime({ offset: true }).nullable().meta({
      description:
        'Когда офис вернул строку на доработку (ISO 8601, только в статусе `rework`); `null` — не `rework`.',
      example: OFFICE_FEEDBACK_EXAMPLE.at,
    }),
    office_edited: z.boolean().meta({
      description:
        '`true` — при принятии офис изменил цену, внесённую оператором (только в статусе `office_checked`): в списке и карточке показывается метка «Изменено офисом». Внесённую оператором цену офис в API оператора не отдаёт — в `shelf_price`/`regular_price` уже цена после правки.',
      example: E.office_edited,
    }),
    office_thanks: z
      .object({
        author: z.string().nullable().meta({
          description: 'Кто из офиса поблагодарил (ФИО); `null` — неизвестен.',
          example: OFFICE_FEEDBACK_EXAMPLE.thanks.author,
        }),
        at: z.iso.datetime({ offset: true }).meta({
          description: 'Когда офис поблагодарил (ISO 8601).',
          example: OFFICE_FEEDBACK_EXAMPLE.thanks.at,
        }),
        comment: z.string().nullable().meta({
          description:
            'Текст благодарности от офиса; `null` — без текста, клиент показывает «Спасибо!».',
          example: OFFICE_FEEDBACK_EXAMPLE.thanks.comment,
        }),
      })
      .nullable()
      .meta({
        description:
          'Благодарность офиса за строку (кнопка «Спасибо», только в статусе `office_checked`); `null` — не благодарили. Оператор её не меняет.',
      }),
    editable: z.boolean().meta({
      description:
        '`false` — строка «Проверено офисом» или маркет не взят мной (блокировки нет, истекла, у другого).',
      example: E.editable,
    }),
    ...ROW_DETAILS_VIEW_FIELDS,
  })
  .meta({
    id: 'AppRow',
    description: 'Строка задания (SKU в маркете) для оператора.',
  });

export type AppRow = z.infer<typeof AppRowSchema>;
