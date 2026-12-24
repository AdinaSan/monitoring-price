import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { StoreRole } from '../../common/enums';
import { chainKindEnum, reserveModeEnum, storeRoleEnum } from './enums';
import { archivableColumns, userRef } from './entity-columns';
import { cities } from './regions';
import { users } from './users';

/**
 * Сети конкурентов и базары (ТЗ, раздел 9: chain). Удалённый конкурент архивируется:
 * пропадает из новых заданий, история цен и PI сохраняется (раздел 7, правило 6).
 */
export const chains = pgTable(
  'chains',
  {
    ...archivableColumns(),
    name: text().notNull(),
    kind: chainKindEnum().notNull(),
    /**
     * В филиалах сети разные цены (Q-61, ответ 43): правило «один основной маркет в регионе»
     * не действует, каждый маркет сети собирается и выбирается в корзину отдельно.
     */
    pricesDiffer: boolean().notNull().default(false),
  },
  (t) => [
    uniqueIndex('chains_name_active_uq')
      .on(sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
  ],
);

/**
 * Наши магазины Korzinka (K097, K083, K102…) — для First Price: у каждого своя цена
 * (our_store_prices) и парные маркеты/базары конкурентов (Q-18, BE-2.13).
 */
export const ourStores = pgTable(
  'our_stores',
  {
    ...archivableColumns(),
    /** Код магазина латиницей (`K097`); кириллица нормализуется при импорте. */
    code: text().notNull(),
    name: text().notNull(),
    cityId: uuid()
      .notNull()
      .references(() => cities.id, { onDelete: 'restrict' }),
    address: text(),
  },
  (t) => [uniqueIndex('our_stores_code_uq').on(t.code)],
);

/**
 * Маркеты конкурентов и базары (ТЗ, раздел 9: store). Регион маркета — через город.
 * `our_store_id` — пара «наш магазин — маркет конкурента»: PI базара считается
 * к цене парного магазина (Q-18).
 */
export const stores = pgTable(
  'stores',
  {
    ...archivableColumns(),
    chainId: uuid()
      .notNull()
      .references(() => chains.id, { onDelete: 'restrict' }),
    cityId: uuid()
      .notNull()
      .references(() => cities.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    address: text(),
    ourStoreId: uuid().references(() => ourStores.id, {
      onDelete: 'set null',
    }),
    /** Основной или резервный маркет сети в регионе (Q-43). */
    role: storeRoleEnum().notNull().default(StoreRole.Primary),
    /** Только у резервного: вся корзина или только недостающие SKU. */
    reserveMode: reserveModeEnum(),
  },
  (t) => [
    check(
      'stores_reserve_mode_chk',
      sql`(${t.role} = 'reserve') = (${t.reserveMode} is not null)`,
    ),
    index('stores_chain_idx').on(t.chainId),
    index('stores_city_idx').on(t.cityId),
    index('stores_our_store_idx').on(t.ourStoreId),
  ],
);

/**
 * Постоянное закрепление «оператор → маркет» (Q-06): применяется к каждой новой волне.
 * Разовое назначение на волну — в tasks.operator_id (assignment_kind = one_time).
 * Снятие закрепления — archived_at, история остаётся.
 * TODO(Q-29): может ли маркет быть закреплён за несколькими операторами одновременно?
 * По умолчанию — нет (одно активное закрепление на маркет); снимается удалением индекса.
 */
export const storeAssignments = pgTable(
  'store_assignments',
  {
    ...archivableColumns(),
    operatorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    storeId: uuid()
      .notNull()
      .references(() => stores.id, { onDelete: 'restrict' }),
    createdBy: userRef('set null'),
  },
  (t) => [
    uniqueIndex('store_assignments_store_active_uq')
      .on(t.storeId)
      .where(sql`${t.archivedAt} is null`),
    index('store_assignments_operator_idx').on(t.operatorId),
  ],
);
