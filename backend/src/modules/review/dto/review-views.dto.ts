import { z } from 'zod';
import {
  ChainKind,
  MarketStatus,
  PackUnit,
  RowAvailability,
  RowStatus,
  RowWarning,
} from '../../../common/enums';
import { ApproveBlock, ReviewRowFilter, SendBlock } from '../review.enums';

const Iso = (description: string) =>
  z.iso
    .datetime({ offset: true })
    .nullable()
    .meta({ description, example: null });
const Person = z
  .object({
    id: z.uuid(),
    full_name: z.string().meta({ example: 'Малика Т.' }),
  })
  .nullable();
const Count = (description: string) =>
  z.int().min(0).meta({ description, example: 0 });

export const ReviewStoresQuerySchema = z.object({
  wave_id: z.uuid().meta({ description: 'Волна.' }),
  status: z
    .enum(MarketStatus)
    .optional()
    .meta({ description: 'Только маркеты в этом статусе.' }),
  region_id: z
    .uuid()
    .optional()
    .meta({ description: 'Только этот регион (в пределах своих).' }),
});

export type ReviewStoresQuery = z.infer<typeof ReviewStoresQuerySchema>;

export const ReviewStoreSchema = z
  .object({
    task_id: z.uuid().meta({ description: 'Маркет в волне (задание).' }),
    version: z.int().meta({
      description:
        'Версия маркета — передать в «на утверждение» и «утвердить» (409 при гонке).',
      example: 7,
    }),
    wave_number: z
      .string()
      .meta({ description: 'Номер волны.', example: '2026-W51' }),
    store: z.object({
      id: z.uuid(),
      name: z.string().meta({ example: 'Юнусабад' }),
      chain_name: z.string().meta({ example: 'Makro' }),
      kind: z
        .enum(ChainKind)
        .meta({ description: '`chain` — сеть, `bazaar` — базар.' }),
    }),
    region_id: z.uuid(),
    status: z.enum(MarketStatus).meta({
      description: 'Статус маркета (ТЗ §7).',
      example: MarketStatus.Collected,
    }),
    operator: Person.meta({
      description: 'Назначенный оператор; null — свободный маркет.',
    }),
    collected_at: Iso('Когда оператор завершил сбор.'),
    sent_to_approval_at: Iso('Когда передан на утверждение; null — ещё нет.'),
    sent_to_approval_by: Person.meta({
      description: 'Кто передал на утверждение.',
    }),
    approved_at: Iso('Когда утверждён.'),
    rows: z
      .object({
        total: Count('Всего строк.'),
        not_marked: Count('Не отмечено оператором.'),
        actual: Count('«Актуально».'),
        entered: Count('Внесено.'),
        attention: Count('«Внимание» — ждут решения офиса.'),
        rework: Count('На доработке.'),
        office_checked: Count('Проверено офисом.'),
      })
      .meta({ description: 'Строки по статусам.' }),
    send_block: z.enum(SendBlock).nullable().meta({
      description:
        'Почему нельзя передать на утверждение; null — можно (`not_collected`, `already_sent`, `rows_not_marked`, `rows_in_rework`, `rows_need_attention`).',
      example: null,
    }),
    approve_block: z.enum(ApproveBlock).nullable().meta({
      description:
        'Почему этот сотрудник не может утвердить; null — может. `four_eyes` — сам проверял строки или передал маркет (подсказка о четырёх глазах).',
      example: ApproveBlock.NotSent,
    }),
  })
  .meta({ id: 'ReviewStore', description: 'Маркет в проверке.' });

export type ReviewStore = z.infer<typeof ReviewStoreSchema>;

export const ReviewStoreListSchema = z
  .object({ items: z.array(ReviewStoreSchema) })
  .meta({ id: 'ReviewStoreList' });

export const ReviewRowsQuerySchema = z.object({
  filter: z.enum(ReviewRowFilter).default(ReviewRowFilter.All).meta({
    description:
      '`all` — все; `warnings` — с предупреждениями; `not_checked` — отмечены оператором, офис не решил; `rework` — на доработке.',
    example: ReviewRowFilter.All,
  }),
});

export type ReviewRowsQuery = z.infer<typeof ReviewRowsQuerySchema>;

const Price = (description: string) =>
  z.int().nullable().meta({ description, example: null });

export const ReviewRowSchema = z
  .object({
    id: z.uuid(),
    version: z.int().meta({
      description: 'Версия строки — для действий (409 при гонке).',
      example: 3,
    }),
    status: z.enum(RowStatus).meta({ example: RowStatus.Attention }),
    sku: z.object({
      id: z.uuid(),
      code: z.string().meta({ example: '101010102-00005' }),
      name: z.string().meta({ example: 'Молоко 2,5% 0,9 л' }),
      pack_qty: z.number().nullable(),
      pack_unit: z.enum(PackUnit).nullable(),
    }),
    category: z
      .object({
        id: z.uuid(),
        name_ru: z.string(),
        name_uz: z.string().nullable(),
        name_en: z.string().nullable(),
      })
      .nullable(),
    availability: z.enum(RowAvailability).nullable().meta({
      description:
        '`in` — есть, `oos` — нет в наличии, `analog` — аналог; null — не отмечено.',
    }),
    shelf_price: Price('Цена на полке, сум.'),
    regular_price: Price('Регулярная цена (без акции), сум.'),
    card_price: Price('Цена по карте, сум (Q-44).'),
    is_promo: z.boolean(),
    promo_type_id: z.uuid().nullable(),
    price_per_our_pack: Price(
      'Цена аналога или другой фасовки в пересчёте на нашу фасовку, сум.',
    ),
    bazaar_avg_price: Price('Базар: средняя из «от–до», сум.'),
    analog_brand: z.string().nullable(),
    analog_description: z.string().nullable(),
    comment: z
      .string()
      .nullable()
      .meta({ description: 'Комментарий оператора.' }),
    warnings: z
      .array(z.enum(RowWarning))
      .meta({ description: 'Предупреждения ввода.' }),
    previous_price: Price('Прошлая проверенная цена на полке, сум.'),
    previous_collected_at: Iso('Когда собрана прошлая цена.'),
    deviation_percent: z.number().nullable().meta({
      description:
        'Отклонение от прошлой цены, % (+12,5 — дороже); null — сравнить не с чем.',
      example: 12.5,
    }),
    photos: z
      .array(z.object({ id: z.uuid(), url: z.string(), thumb_url: z.string() }))
      .meta({ description: 'Фото строки (подписанные ссылки).' }),
    entered_at: Iso('Когда оператор внёс.'),
    reviewed_at: Iso('Когда офис принял.'),
  })
  .meta({ id: 'ReviewRow', description: 'Строка маркета в проверке.' });

export type ReviewRow = z.infer<typeof ReviewRowSchema>;

export const ReviewRowListSchema = z
  .object({ items: z.array(ReviewRowSchema) })
  .meta({ id: 'ReviewRowList' });
