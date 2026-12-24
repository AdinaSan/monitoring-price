import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  pgTable,
  primaryKey,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  priceSum,
  purchasePriceSum,
  quantity,
  updatedAt,
} from './columns.helpers';
import { skus } from './catalog';
import { updatedBy } from './entity-columns';
import { ourStores } from './stores';

/**
 * Продажи и закуп SKU по всей сети Korzinka (Q-61, ответ 46; лист «Продажи» файла «Цены и
 * продажи»): объём продаж — вес SKU в PI (ТЗ §6: по сети за 10 дней до сбора, один на все
 * регионы). Коммерческая тайна: только офис, в API оператора не уходит.
 */
export const skuSales = pgTable(
  'sku_sales',
  {
    skuId: uuid()
      .primaryKey()
      .references(() => skus.id, { onDelete: 'cascade' }),
    /** Объём продаж за период, в единицах продажи SKU (шт или кг). */
    salesQty: quantity().notNull(),
    /** Закупочная цена за единицу, сум. */
    purchasePrice: purchasePriceSum(),
    /** Период продаж из файла; null — не указан. */
    periodFrom: date({ mode: 'string' }),
    periodTo: date({ mode: 'string' }),
    updatedAt: updatedAt(),
    updatedBy: updatedBy(),
  },
  (t) => [check('sku_sales_qty_chk', sql`${t.salesQty} >= 0`)],
);

/**
 * Цена SKU в нашем магазине (Q-61, ответ 46; лист «Цены», строка «магазин + товар»). Одна на
 * все корзины: из неё собираются цены версии корзины на старте сбора (`our_store_prices`).
 */
export const skuStorePrices = pgTable(
  'sku_store_prices',
  {
    ourStoreId: uuid()
      .notNull()
      .references(() => ourStores.id, { onDelete: 'cascade' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'cascade' }),
    /** Цена на полке (с нашей акцией, если идёт), сум. */
    price: priceSum().notNull(),
    /** Цена без акции, сум. */
    regularPrice: priceSum(),
    /** Последний день нашей акции включительно. */
    promoUntil: date({ mode: 'string' }),
    updatedAt: updatedAt(),
    updatedBy: updatedBy(),
  },
  (t) => [
    primaryKey({ columns: [t.ourStoreId, t.skuId] }),
    index('sku_store_prices_sku_idx').on(t.skuId),
    check(
      'sku_store_prices_price_chk',
      sql`${t.price} > 0 and (${t.regularPrice} is null or ${t.regularPrice} > 0)`,
    ),
  ],
);
