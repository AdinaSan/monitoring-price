import { sql } from 'drizzle-orm';
import { integer, numeric, timestamp, uuid } from 'drizzle-orm/pg-core';

/*
 * Примитивы колонок без внешних ключей. Колонки со ссылкой на users (updated_by, created_by…)
 * и наборы общих колонок — в entity-columns.ts (там импорт таблицы users).
 * Имена колонок в БД получаются из ключей автоматически (casing: snake_case).
 * Функции возвращают новые builder'ы — каждой таблице свои экземпляры колонок.
 */

/** Точность денежных сумм с дробной частью: до 10^12 сум, 2 знака (тийины). */
const DERIVED_PRICE = { precision: 14, scale: 2 } as const;
/** Закупочная цена из SAP приходит с 4 знаками (средняя себестоимость: 11666.6256). */
const PURCHASE_PRICE = { precision: 14, scale: 4 } as const;
/** Количество: штуки или вес/объём с 3 знаками (4499.482 кг продаж, 1.5 л фасовки). */
const QUANTITY = { precision: 14, scale: 3 } as const;
/** Агрегаты оборота (цена × объём по корзине): до 10^17 сум. */
const TURNOVER = { precision: 20, scale: 3 } as const;
/** Значение индекса PI: 0.908275… */
const INDEX_VALUE = { precision: 12, scale: 6 } as const;

/** Первичный ключ: UUID v7 (PostgreSQL 18+ `uuidv7()`), упорядочен по времени — компактные индексы. */
export const primaryId = () =>
  uuid()
    .primaryKey()
    .default(sql`uuidv7()`);

/** Момент со смещением часового пояса; в БД — timestamptz. */
export const timestamptz = () =>
  timestamp({ withTimezone: true, mode: 'date' });

export const createdAt = () => timestamptz().notNull().defaultNow();

export const updatedAt = () =>
  timestamptz()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Мягкое удаление: null — запись активна. */
export const archivedAt = () => timestamptz();

/**
 * Цена за упаковку в целых сум (int4, максимум 2 147 483 647 сум).
 * Сум не используется с дробной частью на ценниках, а int4 вдвое компактнее bigint
 * в самой большой таблице (task_rows). Суммы оборотов — numeric, см. turnoverSum().
 */
export const priceSum = () => integer();

/** Расчётная цена с копейками (пересчёт аналога на нашу фасовку, средняя базара), сум. */
export const derivedPriceSum = () =>
  numeric({ ...DERIVED_PRICE, mode: 'number' });

/** Закупочная цена за единицу, сум, точность как в выгрузке SAP. */
export const purchasePriceSum = () =>
  numeric({ ...PURCHASE_PRICE, mode: 'number' });

/** Количество (шт, кг, л…) — единица указывается рядом или в комментарии колонки. */
export const quantity = () => numeric({ ...QUANTITY, mode: 'number' });

/** Оборот, сум (цена × объём продаж). */
export const turnoverSum = () => numeric({ ...TURNOVER, mode: 'number' });

/** Значение индекса (PI). */
export const indexValue = () => numeric({ ...INDEX_VALUE, mode: 'number' });
