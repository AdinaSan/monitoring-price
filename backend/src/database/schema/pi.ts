import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { indexValue, turnoverSum } from './columns.helpers';
import { appendOnlyColumns } from './entity-columns';
import { piModeEnum, productGroupEnum } from './enums';
import { baskets } from './baskets';
import { regions } from './regions';
import { chains } from './stores';
import { waves } from './waves';

/**
 * Снимки прайс-индекса (ТЗ, разделы 6 и 9: pi_snapshot; BE-5.07, Q-02): считаются по
 * утверждённым строкам. null в разрезе означает «все»: chain_id = null — рынок (по сумме
 * оборотов), product_group = null — вся корзина, region_id = null — все регионы.
 * Пересчёт заменяет снимок (уникальность разреза с NULLS NOT DISTINCT).
 * Оборот — производная от объёма продаж: в API оператора не отдаётся.
 */
export const piSnapshots = pgTable(
  'pi_snapshots',
  {
    ...appendOnlyColumns(),
    waveId: uuid()
      .notNull()
      .references(() => waves.id, { onDelete: 'cascade' }),
    basketId: uuid()
      .notNull()
      .references(() => baskets.id, { onDelete: 'restrict' }),
    chainId: uuid().references(() => chains.id, { onDelete: 'restrict' }),
    regionId: uuid().references(() => regions.id, { onDelete: 'restrict' }),
    productGroup: productGroupEnum(),
    mode: piModeEnum().notNull(),
    /** Только точные совпадения (без аналогов) — фильтр этапа 3. */
    exactMatchOnly: boolean().notNull().default(false),
    /** Значение PI = Σ(наша цена × Q) / Σ(цена конкурента × Q); null — нет найденных SKU. */
    pi: indexValue(),
    /** Найдено N из M SKU (покрытие). */
    foundCount: integer().notNull(),
    totalCount: integer().notNull(),
    /** Аналогов среди найденных (доля аналогов рядом с PI). */
    analogCount: integer().notNull().default(0),
    /** Числитель: наш оборот по найденным SKU, сум. */
    ourTurnover: turnoverSum(),
    /** Знаменатель: оборот конкурента по найденным SKU, сум. */
    competitorTurnover: turnoverSum(),
    /** Формула метрики `pi`, по которой посчитан снимок (Q-48), и её версия в справочнике. */
    formula: text(),
    metricVersion: integer(),
  },
  (t) => [
    unique('pi_snapshots_slice_uq')
      .on(
        t.waveId,
        t.chainId,
        t.regionId,
        t.productGroup,
        t.mode,
        t.exactMatchOnly,
      )
      .nullsNotDistinct(),
    index('pi_snapshots_basket_idx').on(t.basketId, t.createdAt),
    check(
      'pi_snapshots_counts_chk',
      sql`${t.foundCount} >= 0 and ${t.foundCount} <= ${t.totalCount} and ${t.analogCount} >= 0 and ${t.analogCount} <= ${t.foundCount}`,
    ),
  ],
);
