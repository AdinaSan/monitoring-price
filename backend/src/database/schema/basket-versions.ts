import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BasketVersionStatus } from '../../common/enums';
import {
  priceSum,
  purchasePriceSum,
  quantity,
  timestamptz,
} from './columns.helpers';
import { sqlText } from './constraints';
import { baseColumns, userRef } from './entity-columns';
import { basketVersionStatusEnum } from './enums';
import { baskets } from './baskets';
import { skus } from './catalog';
import { ourStores } from './stores';

/**
 * Версии корзины (ТЗ, раздел 9: basket_version; BE-2.05). Загрузка xlsx создаёт черновик;
 * применение делает версию активной (одна на корзину), прежняя → superseded.
 * Активная и заменённые версии не меняются: волна ссылается на версию и тем фиксирует веса.
 */
export const basketVersions = pgTable(
  'basket_versions',
  {
    ...baseColumns(),
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'restrict' }),
    /** Порядковый номер версии внутри корзины: 1, 2, 3… */
    version: integer().notNull(),
    status: basketVersionStatusEnum()
      .notNull()
      .default(BasketVersionStatus.Draft),
    validFrom: date({ mode: 'string' }),
    /** Период объёма продаж из заголовка xlsx («Объём продаж 12.09–22.09»), Q-26. */
    salesPeriodFrom: date({ mode: 'string' }),
    salesPeriodTo: date({ mode: 'string' }),
    /** Ключ загруженного xlsx в файловом хранилище. */
    sourceFileKey: text(),
    createdBy: userRef('set null'),
    activatedAt: timestamptz(),
    activatedBy: userRef('set null'),
  },
  (t) => [
    unique('basket_versions_basket_version_uq').on(t.basketId, t.version),
    uniqueIndex('basket_versions_basket_active_uq')
      .on(t.basketId)
      .where(sql`${t.status} = ${sqlText(BasketVersionStatus.Active)}`),
    check('basket_versions_version_chk', sql`${t.version} > 0`),
  ],
);

/**
 * Состав версии корзины (ТЗ, раздел 9: basket_item) и цены Korzinka — не секретны.
 * Секретные объём продаж и закупочная цена — в basket_item_commercials.
 */
export const basketItems = pgTable(
  'basket_items',
  {
    ...baseColumns(),
    versionId: uuid()
      .notNull()
      .references(() => basketVersions.id, { onDelete: 'cascade' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'restrict' }),
    /** Текущая цена Korzinka (РЦ, с нашей акцией, если она идёт), сум. */
    ourPrice: priceSum(),
    /** «Цена без учёта РМ» — регулярная цена Korzinka, сум; для регулярного PI. */
    ourRegularPrice: priceSum(),
    /** Срок нашей акции (РМ); заглушка 9999-12-31 из xlsx сохраняется как null. */
    ourPromoUntil: date({ mode: 'string' }),
    /** Порядок строк как в загруженном файле. */
    sortOrder: integer().notNull().default(0),
  },
  (t) => [
    unique('basket_items_version_sku_uq').on(t.versionId, t.skuId),
    index('basket_items_sku_idx').on(t.skuId),
    check(
      'basket_items_prices_chk',
      sql`(${t.ourPrice} is null or ${t.ourPrice} > 0) and (${t.ourRegularPrice} is null or ${t.ourRegularPrice} > 0)`,
    ),
  ],
);

/**
 * Коммерческая тайна строки корзины (ТЗ, разделы 2 и 9; BE-1.07): объём продаж (вес SKU в PI)
 * и закупочная цена. Отдельная таблица 1:1 — запросы API оператора её просто не подключают.
 * Видят только менеджер, утверждающий, суперадмин.
 */
export const basketItemCommercials = pgTable(
  'basket_item_commercials',
  {
    basketItemId: uuid()
      .primaryKey()
      .references(() => basketItems.id, { onDelete: 'cascade' }),
    /** Объём продаж Korzinka за период (шт или кг — как продаётся SKU); вес Q в формуле PI. */
    salesQty: quantity().notNull(),
    /** Закупочная цена за единицу, сум (дробная — как в SAP). */
    purchasePrice: purchasePriceSum(),
  },
  (t) => [
    check('basket_item_commercials_sales_qty_chk', sql`${t.salesQty} >= 0`),
  ],
);

/**
 * Цены Korzinka по нашим магазинам для строки корзины (Q-18, BE-2.13): в First Price
 * у K097, K083, K102 свои РЦ; базар сравнивается с ценой парного магазина.
 */
export const ourStorePrices = pgTable(
  'our_store_prices',
  {
    ...baseColumns(),
    basketItemId: uuid()
      .notNull()
      .references(() => basketItems.id, { onDelete: 'cascade' }),
    ourStoreId: uuid()
      .notNull()
      .references(() => ourStores.id, { onDelete: 'restrict' }),
    /** Цена в нашем магазине, сум. */
    price: priceSum().notNull(),
    /** Регулярная цена в нашем магазине (без РМ), сум. */
    regularPrice: priceSum(),
  },
  (t) => [
    unique('our_store_prices_item_store_uq').on(t.basketItemId, t.ourStoreId),
    index('our_store_prices_store_idx').on(t.ourStoreId),
    check('our_store_prices_price_chk', sql`${t.price} > 0`),
  ],
);
