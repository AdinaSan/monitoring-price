import { z } from 'zod';
import {
  ChainKind,
  MarketStatus,
  PackUnit,
  RowAvailability,
  RowStatus,
  RowWarning,
} from '../../../common/enums';
import { idField, nullableIdField } from '../../../common/dto/doc-fields';
import { ApproveBlock, ReviewRowFilter, SendBlock } from '../review.enums';

const Iso = (description: string) =>
  z.iso
    .datetime({ offset: true })
    .nullable()
    .meta({ description, example: null });
const Person = z
  .object({
    id: idField('Сотрудник или оператор.'),
    full_name: z.string().meta({ description: 'ФИО.', example: 'Малика Т.' }),
  })
  .nullable();
const Count = (description: string) =>
  z.int().min(0).meta({ description, example: 0 });

export const ReviewStoresQuerySchema = z.object({
  wave_id: z.uuid().meta({
    description: 'Волна.',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
  }),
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
    task_id: z.uuid().meta({
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
      description: 'Маркет в волне (задание).',
    }),
    version: z.int().meta({
      description:
        'Версия маркета — передать в «на утверждение» и «утвердить» (409 при гонке).',
      example: 7,
    }),
    wave_number: z
      .string()
      .meta({ description: 'Номер волны.', example: '2026-W51' }),
    store: z
      .object({
        id: idField('Маркет конкурента.'),
        name: z
          .string()
          .meta({ description: 'Название маркета.', example: 'Юнусабад' }),
        chain_name: z
          .string()
          .meta({ description: 'Сеть или базар.', example: 'Makro' }),
        kind: z
          .enum(ChainKind)
          .meta({ description: '`chain` — сеть, `bazaar` — базар.' }),
      })
      .meta({ description: 'Маркет конкурента.' }),
    region_id: idField('Регион маркета.'),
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
        'Почему нельзя передать на утверждение; null — можно (`not_collected`, `already_sent`, `rows_in_rework`, `rows_need_attention`; `rows_not_marked` — в маркете не отмечена ни одна строка). Неотмеченные SKU при остальных отмеченных передаче не мешают, но нужен `accept_not_marked` (см. `rows.not_marked`).',
      example: null,
    }),
    approve_block: z.enum(ApproveBlock).nullable().meta({
      description:
        'Почему этот сотрудник не может утвердить; null — может (у суперадмина — и для ещё не переданного маркета, готового к передаче). `four_eyes` — сам проверял строки или передал маркет (подсказка о четырёх глазах).',
      example: ApproveBlock.NotSent,
    }),
  })
  .meta({ id: 'ReviewStore', description: 'Маркет в проверке.' });

export type ReviewStore = z.infer<typeof ReviewStoreSchema>;

export const ReviewStoreListSchema = z
  .object({
    items: z
      .array(ReviewStoreSchema)
      .meta({ description: 'Маркеты волны в ваших регионах.' }),
  })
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
    id: idField('Строка маркета.'),
    version: z.int().meta({
      description: 'Версия строки — для действий (409 при гонке).',
      example: 3,
    }),
    status: z.enum(RowStatus).meta({
      description: 'Статус строки (ТЗ §7).',
      example: RowStatus.Attention,
    }),
    sku: z
      .object({
        id: idField('SKU из справочника.'),
        code: z
          .string()
          .meta({ description: 'Код SAP.', example: '101010102-00005' }),
        name: z
          .string()
          .meta({ description: 'Название.', example: 'Молоко 2,5% 0,9 л' }),
        pack_qty: z.number().nullable().meta({
          description: 'Фасовка: количество в единицах `pack_unit`.',
          example: 0.9,
        }),
        pack_unit: z
          .enum(PackUnit)
          .nullable()
          .meta({ description: 'Единица фасовки.', example: PackUnit.Liter }),
      })
      .meta({ description: 'SKU строки.' }),
    category: z
      .object({
        id: idField('Категория.'),
        name_ru: z
          .string()
          .meta({ description: 'Название (RU).', example: 'Молочное' }),
        name_uz: z
          .string()
          .nullable()
          .meta({ description: 'Название (UZ).', example: 'Sut mahsulotlari' }),
        name_en: z
          .string()
          .nullable()
          .meta({ description: 'Название (EN).', example: 'Dairy' }),
      })
      .nullable()
      .meta({ description: 'Категория SKU; null — без категории.' }),
    availability: z.enum(RowAvailability).nullable().meta({
      description:
        '`in` — есть, `oos` — нет в наличии, `analog` — аналог; null — не отмечено.',
    }),
    shelf_price: Price('Цена на полке, сум.'),
    regular_price: Price('Регулярная цена (без акции), сум.'),
    card_price: Price('Цена по карте, сум (Q-44).'),
    is_promo: z
      .boolean()
      .meta({ description: 'На полке акция.', example: false }),
    promo_type_id: nullableIdField('Тип промо (механика); null — без акции.'),
    price_per_our_pack: Price(
      'Цена аналога или другой фасовки в пересчёте на нашу фасовку, сум.',
    ),
    bazaar_avg_price: Price('Базар: средняя из «от–до», сум.'),
    analog_brand: z
      .string()
      .nullable()
      .meta({ description: 'Аналог: бренд.', example: null }),
    analog_description: z
      .string()
      .nullable()
      .meta({ description: 'Аналог: описание и фасовка.', example: null }),
    comment: z
      .string()
      .nullable()
      .meta({ description: 'Комментарий оператора.', example: null }),
    warnings: z
      .array(z.enum(RowWarning))
      .meta({ description: 'Предупреждения ввода.' }),
    our_price: Price(
      'Цена Korzinka, с которой сравнивается строка (ТЗ §6): парный магазин маркета → опорный магазин корзины в регионе → РЦ версии корзины; null — нашей цены нет. Только для офиса.',
    ),
    previous_price: Price('Прошлая проверенная цена на полке, сум.'),
    previous_collected_at: Iso('Когда собрана прошлая цена.'),
    deviation_percent: z.number().nullable().meta({
      description:
        'Отклонение от прошлой цены, % (+12,5 — дороже); null — сравнить не с чем.',
      example: 12.5,
    }),
    photos: z
      .array(
        z.object({
          id: idField('Фото.'),
          url: z.string().meta({
            description:
              'Подписанная ссылка на оригинал (живёт PHOTO_LINK_TTL_SECONDS).',
            example:
              '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01/original?exp=…&sig=…',
          }),
          thumb_url: z.string().meta({
            description: 'Подписанная ссылка на превью.',
            example:
              '/api/v1/files/photos/0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01/thumb?exp=…&sig=…',
          }),
        }),
      )
      .meta({ description: 'Фото строки (подписанные ссылки).' }),
    entered_at: Iso('Когда оператор внёс.'),
    reviewed_at: Iso('Когда офис принял.'),
  })
  .meta({ id: 'ReviewRow', description: 'Строка маркета в проверке.' });

export type ReviewRow = z.infer<typeof ReviewRowSchema>;

export const ReviewRowListSchema = z
  .object({
    items: z
      .array(ReviewRowSchema)
      .meta({ description: 'Строки маркета под фильтром.' }),
  })
  .meta({ id: 'ReviewRowList' });
