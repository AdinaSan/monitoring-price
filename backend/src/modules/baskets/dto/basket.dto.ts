import { z } from 'zod';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import { BasketFrequency, BasketKind, SkuSet } from '../../../common/enums';
import {
  BasketCompositionKindSchema,
  SkuSetSchema,
} from '../../basket-composition/dto/composition.dto';
import { BASKET_EXAMPLE, UNCOLLECTED_CHAIN_EXAMPLE } from './baskets.examples';

const datetime = () => z.iso.datetime({ offset: true });
const isoDate = () => z.iso.date();

export const UncollectedChainSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сети.',
      example: UNCOLLECTED_CHAIN_EXAMPLE.id,
    }),
    name: z.string().meta({
      description: 'Название сети.',
      example: UNCOLLECTED_CHAIN_EXAMPLE.name,
    }),
    stores_count: z.int().min(1).meta({
      description: 'Сколько действующих маркетов сети привязано к корзине.',
      example: UNCOLLECTED_CHAIN_EXAMPLE.stores_count,
    }),
  })
  .meta({
    id: 'UncollectedChain',
    description: 'Сеть с привязанными маркетами, которой нет в конкурентах.',
  });

export const UserRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сотрудника.',
      example: BASKET_EXAMPLE.owner.id,
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: BASKET_EXAMPLE.owner.full_name }),
  })
  .meta({ id: 'UserRef', description: 'Сотрудник (кратко).' });

export const BasketFrequencySchema = z.enum(BasketFrequency).meta({
  description:
    'Повтор волн. С датой начала (`start_date`): `once` — одна волна по датам; `week` / `two_weeks` — каждые 7 / 14 дней от даты начала; `month` — того же числа каждого месяца. Без даты начала (по дню недели): `week` — каждую неделю в день старта; `two_weeks` — раз в 14 дней от последней волны корзины; `month` — в первый день старта календарного месяца.',
  example: BasketFrequency.Week,
});

export const BasketScheduleSchema = z
  .object({
    frequency: BasketFrequencySchema,
    start_date: isoDate().nullable().meta({
      description:
        'Дата начала первой волны; `null` — расписание задано днём недели, без даты.',
      example: '2026-12-28',
    }),
    end_date: isoDate().nullable().meta({
      description:
        'Последний день сбора первой волны включительно; `null`, если нет `start_date`.',
      example: '2026-12-30',
    }),
    start_weekday: z.int().min(1).max(7).meta({
      description:
        'День старта волны, ISO: 1 — понедельник … 7 — воскресенье. Волна стартует в 00:00 этого дня по Asia/Tashkent.',
      example: 1,
    }),
    collection_days: z.int().positive().meta({
      description:
        'Срок сбора, суток от старта (Q-08): волна пн 00:00 со сроком 3 закрывается в чт 00:00. По сроку «Не начат» → «Не собрано», «В работе» → «Собрано».',
      example: 3,
    }),
    collection_days_default: z.int().positive().meta({
      description:
        'Срок по умолчанию для этой частоты — параметр системы (`collection_days_week` / `_two_weeks` / `_month`: 3/5/7). Подсказка для формы.',
      example: 3,
    }),
    is_active: z.boolean().meta({
      description: 'Выключенное расписание волн не создаёт.',
      example: true,
    }),
    updated_at: datetime().meta({
      description: 'Когда расписание менялось.',
      example: '2026-12-01T09:00:00.000Z',
    }),
  })
  .meta({
    id: 'BasketSchedule',
    description:
      'Расписание волн корзины. Изменения действуют со следующей волны: текущая волна хранит свои сроки.',
  });

export const BasketVersionSummarySchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id версии.',
      example: BASKET_EXAMPLE.versionId,
    }),
    version: z
      .int()
      .positive()
      .meta({ description: 'Номер версии в корзине.', example: 2 }),
    valid_from: isoDate().nullable().meta({
      description: 'С какой даты действует; `null` — не указано.',
      example: '2026-11-04',
    }),
    sales_period_from: isoDate().nullable().meta({
      description: 'Начало периода объёма продаж (веса SKU в PI).',
      example: '2026-10-25',
    }),
    sales_period_to: isoDate().nullable().meta({
      description: 'Конец периода объёма продаж.',
      example: '2026-11-03',
    }),
    items_count: z.int().min(0).meta({
      description: 'Сколько SKU в версии — столько строк в каждом задании.',
      example: 346,
    }),
  })
  .meta({
    id: 'BasketVersionSummary',
    description:
      'Активная версия корзины: из неё следующая волна возьмёт состав и веса SKU.',
  });

export const BasketKindSchema = z.enum(BasketKind).meta({
  id: 'BasketKind',
  description:
    '`regular` — постоянная корзина, сборы повторяются; `once` — разовая (акция, проверка): один сбор, повтор только `once`.',
  example: BasketKind.Regular,
});

export const BasketSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id корзины.', example: BASKET_EXAMPLE.id }),
    code: z.string().meta({
      description:
        'Стабильный код (`KVI`, `SKVI`, `FIRST_PRICE`) — для импорта и выгрузок.',
      example: 'KVI',
    }),
    name: z.string().meta({ description: 'Название.', example: 'KVI' }),
    kind: BasketKindSchema,
    composition: BasketCompositionKindSchema,
    set_code: SkuSetSchema.nullable().meta({
      description:
        'Набор справочника, из которого собирается состав; `null`, если состав не по набору.',
      example: SkuSet.Kvi,
    }),
    description: z.string().nullable().meta({
      description: 'Описание; `null` — нет.',
      example: 'Ключевые товары, по которым покупатель сравнивает цены',
    }),
    owner: UserRefSchema.nullable().meta({
      description: 'Ответственный сотрудник офиса; `null` — не назначен.',
    }),
    schedule: BasketScheduleSchema.nullable().meta({
      description: 'Расписание; `null` — не задано, волны не создаются.',
    }),
    active_version: BasketVersionSummarySchema.nullable().meta({
      description:
        'Активная версия; `null` — нет (волна не создаётся, загрузка версий — BE-2.05).',
    }),
    competitors_count: z.int().min(0).meta({
      description: 'Конкурентов (сетей) в корзине, включая архивные.',
      example: 7,
    }),
    stores_count: z.int().min(0).meta({
      description: 'Маркетов, привязанных к корзине.',
      example: 7,
    }),
    collectable_stores_count: z.int().min(0).meta({
      description:
        'Маркетов, которые получат задание в начале волны: действующие, их сеть есть в конкурентах корзины (резервные «только недостающие» не считаются). `0` — волна не создастся.',
      example: 7,
    }),
    uncollected_chains: z.array(UncollectedChainSchema).meta({
      description:
        'Сети, чьи маркеты привязаны к корзине, но в волну не попадут: сети нет в конкурентах. Исправить — `POST /admin/baskets/{id}/competitors`. Пусто — таких нет.',
    }),
    operators: z.array(UserRefSchema).meta({
      description:
        'Операторы корзины по алфавиту (без архивных). Маркеты без закреплённого оператора делятся между ними поровну внутри их регионов.',
    }),
    archived_at: datetime().nullable().meta({
      description: 'Когда отправлена в архив; `null` — действующая.',
      example: null,
    }),
    created_at: datetime().meta({
      description: 'Когда создана.',
      example: '2026-09-01T06:00:00.000Z',
    }),
    updated_at: datetime().meta({
      description: 'Когда изменена.',
      example: '2026-12-01T09:00:00.000Z',
    }),
  })
  .meta({
    id: 'Basket',
    description:
      'Корзина мониторинга (ТЗ §5, §9). Не привязана к региону (Q-18) — к маркетам.',
  });

export type Basket = z.infer<typeof BasketSchema>;
export type BasketSchedule = z.infer<typeof BasketScheduleSchema>;
export type UserRef = z.infer<typeof UserRefSchema>;

export const BasketPageSchema = paginatedResponseSchema(
  BasketSchema,
  'BasketPage',
);
