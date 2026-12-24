import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  pgTable,
  primaryKey,
  smallint,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  BasketComposition,
  BasketFrequency,
  BasketKind,
} from '../../common/enums';
import { createdAt } from './columns.helpers';
import { ISO_WEEKDAY, sqlNumber, sqlText } from './constraints';
import { archivableColumns, baseColumns, userRef } from './entity-columns';
import { skus } from './catalog';
import {
  basketCompositionEnum,
  basketFrequencyEnum,
  basketKindEnum,
  skuSetEnum,
} from './enums';
import { regions } from './regions';
import { chains, ourStores, stores } from './stores';
import { users } from './users';

/**
 * Корзины мониторинга (ТЗ, раздел 9): KVI, SKVI, First Price. Не привязаны к региону (Q-18).
 * Состав и данные Korzinka — в версиях (basket_versions).
 */
export const baskets = pgTable(
  'baskets',
  {
    ...archivableColumns(),
    /** Стабильный код — для импорта и выгрузок; при создании в админке генерируется сам (Q-61). */
    code: text().notNull().unique('baskets_code_uq'),
    name: text().notNull(),
    description: text(),
    /** Ответственный за корзину сотрудник офиса. */
    ownerId: userRef('set null'),
    /** Регулярная или разовая (Q-61). */
    kind: basketKindEnum().notNull().default(BasketKind.Regular),
    /** Откуда берётся состав: файл корзины, набор SKU или выбранный список. */
    composition: basketCompositionEnum()
      .notNull()
      .default(BasketComposition.File),
    /** Набор SKU для `composition = set`. */
    setCode: skuSetEnum(),
  },
  (t) => [
    check(
      'baskets_set_code_chk',
      sql`(${t.composition} = ${sqlText(BasketComposition.Set)}) = (${t.setCode} is not null)`,
    ),
  ],
);

/** SKU, выбранные в корзину вручную (`composition = list`); порядок — как выбирали. */
export const basketSkus = pgTable(
  'basket_skus',
  {
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'cascade' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.basketId, t.skuId] }),
    index('basket_skus_sku_idx').on(t.skuId),
  ],
);

/**
 * Расписание корзины (ТЗ, раздел 9: basket_schedule; BE-2.06, BE-2.14). Одно на корзину.
 * Изменения действуют со следующей волны (раздел 7, правило 5): волна хранит свои сроки.
 */
export const basketSchedules = pgTable(
  'basket_schedules',
  {
    ...baseColumns(),
    basketId: uuid()
      .notNull()
      .unique('basket_schedules_basket_uq')
      .references(() => baskets.id, { onDelete: 'cascade' }),
    frequency: basketFrequencyEnum().notNull(),
    /**
     * Дата начала первой волны, от неё отсчитываются повторы. null — расписание задано днём
     * недели (`start_weekday`), без конкретной даты.
     */
    startDate: date({ mode: 'string' }),
    /** День старта волны, ISO: 1 — понедельник … 7 — воскресенье (при `start_date` — его день). */
    startWeekday: smallint().notNull(),
    /** Срок сбора, дней от старта волны (Q-08; по умолчанию 3/5/7 — параметры системы). */
    collectionDays: smallint().notNull(),
    /** Выключенное расписание не создаёт волн. */
    isActive: boolean().notNull().default(true),
  },
  (t) => [
    check(
      'basket_schedules_weekday_chk',
      sql`${t.startWeekday} between ${sqlNumber(ISO_WEEKDAY.min)} and ${sqlNumber(ISO_WEEKDAY.max)}`,
    ),
    check('basket_schedules_collection_days_chk', sql`${t.collectionDays} > 0`),
    // Сравнение как текст: новое значение enum нельзя использовать в той же миграции, где оно добавлено.
    check(
      'basket_schedules_once_date_chk',
      sql`${t.frequency}::text <> ${sqlText(BasketFrequency.Once)} or ${t.startDate} is not null`,
    ),
  ],
);

/**
 * Список конкурентов корзины (ТЗ, раздел 9: basket_schedule.competitor_ids[]).
 * Текущий список; на старте волны он копируется в wave_competitors и дальше не влияет на неё.
 */
export const basketCompetitors = pgTable(
  'basket_competitors',
  {
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'cascade' }),
    chainId: uuid()
      .notNull()
      .references(() => chains.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.basketId, t.chainId] }),
    index('basket_competitors_chain_idx').on(t.chainId),
  ],
);

/**
 * Привязка корзин к маркетам (ТЗ, раздел 5: «Маркеты и регионы… привязка корзин»):
 * по ней генерируются задания волны «маркет × корзина» (BE-2.08).
 */
export const basketStores = pgTable(
  'basket_stores',
  {
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'cascade' }),
    storeId: uuid()
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.basketId, t.storeId] }),
    index('basket_stores_store_idx').on(t.storeId),
  ],
);

/**
 * Операторы корзины: кто собирает её по умолчанию. На старте волны маркеты без закреплённого
 * оператора (`store_assignments`) делятся между ними поровну внутри регионов.
 */
export const basketOperators = pgTable(
  'basket_operators',
  {
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'cascade' }),
    operatorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.basketId, t.operatorId] }),
    index('basket_operators_operator_idx').on(t.operatorId),
  ],
);

/**
 * Опорный магазин Korzinka корзины в регионе (ответ 2.1, Q-42; BE-2.17): с его ценой
 * сравниваются маркеты региона без парного зонального магазина. Один на корзину и регион.
 */
export const basketRegionStores = pgTable(
  'basket_region_stores',
  {
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'cascade' }),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    ourStoreId: uuid()
      .notNull()
      .references(() => ourStores.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.basketId, t.regionId] }),
    index('basket_region_stores_our_store_idx').on(t.ourStoreId),
  ],
);
