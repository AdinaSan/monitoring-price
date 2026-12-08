import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { derivedPriceSum, quantity, timestamptz } from './columns.helpers';
import { ISO_WEEK, sqlNumber } from './constraints';
import { baseColumns, userRef } from './entity-columns';
import { baskets } from './baskets';
import { skus } from './catalog';
import { importSessions } from './imports';
import { regions } from './regions';
import { chains } from './stores';

/**
 * Прошлая волна, загруженная из Excel в формате upd.xlsx (BE-11.04): закрытая историческая волна
 * одной корзины в одном регионе — чтобы тренды PI не начинались с нуля. Помечена как загруженная,
 * в сбор не попадает; одна на корзину, регион и ISO-неделю. Неделя, где есть собранная волна
 * корзины, не загружается (данные сбора главнее).
 */
export const historyWaves = pgTable(
  'history_waves',
  {
    ...baseColumns(),
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'restrict' }),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    /** ISO-год и номер недели даты волны (Q-07), как у собранных волн. */
    isoYear: smallint().notNull(),
    number: smallint().notNull(),
    /** Начало дня даты волны в поясе бизнес-логики. */
    startsAt: timestamptz().notNull(),
    fileName: text().notNull(),
    /** Сессия загрузки, из которой применена волна. */
    importSessionId: uuid().references(() => importSessions.id, {
      onDelete: 'set null',
    }),
    createdBy: userRef().notNull(),
  },
  (t) => [
    unique('history_waves_basket_region_week_uq').on(
      t.basketId,
      t.regionId,
      t.isoYear,
      t.number,
    ),
    index('history_waves_basket_starts_idx').on(t.basketId, t.startsAt),
    check(
      'history_waves_number_chk',
      sql`${t.number} between ${sqlNumber(ISO_WEEK.min)} and ${sqlNumber(ISO_WEEK.max)}`,
    ),
  ],
);

/**
 * Цена конкурента по SKU в загруженной волне: наша цена и объём продаж — из того же файла.
 * `competitor_price = null` — товара не было («Товар отсутствует», 0 или пусто): SKU входит
 * в «найдено N из M», но не в PI. Объём продаж — коммерческая тайна, только для офиса.
 */
export const historyWaveRows = pgTable(
  'history_wave_rows',
  {
    historyWaveId: uuid()
      .notNull()
      .references(() => historyWaves.id, { onDelete: 'cascade' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'restrict' }),
    chainId: uuid()
      .notNull()
      .references(() => chains.id, { onDelete: 'restrict' }),
    ourPrice: derivedPriceSum(),
    salesQty: quantity().notNull(),
    competitorPrice: derivedPriceSum(),
  },
  (t) => [
    primaryKey({ columns: [t.historyWaveId, t.skuId, t.chainId] }),
    index('history_wave_rows_chain_idx').on(t.chainId),
    index('history_wave_rows_sku_idx').on(t.skuId),
    check(
      'history_wave_rows_prices_chk',
      sql`(${t.ourPrice} is null or ${t.ourPrice} > 0) and (${t.competitorPrice} is null or ${t.competitorPrice} > 0) and ${t.salesQty} >= 0`,
    ),
  ],
);
