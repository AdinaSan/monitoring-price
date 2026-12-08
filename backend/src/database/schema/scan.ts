import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  createdAt,
  primaryId,
  timestamptz,
  updatedAt,
} from './columns.helpers';
import { userRef } from './entity-columns';
import { skus } from './catalog';
import { regions } from './regions';
import { chains } from './stores';
import { taskRows } from './task-rows';

/**
 * Привязка «штрихкод → SKU корзины» сканера Mini App (BE-7.02): код, найденный в маркете сети
 * конкурента, запомнен как аналог SKU корзины. Ключ — (штрихкод, сеть, регион маркета): в следующей
 * волне тот же код в любом маркете этой сети и региона найдётся как аналог этого SKU.
 * Новая привязка того же ключа заменяет прежнюю (последняя побеждает). `ean` хранится в канонической
 * форме: EAN-8 или EAN-13 (UPC-A с ведущим нулём).
 */
export const scanEanBindings = pgTable(
  'scan_ean_bindings',
  {
    id: primaryId(),
    ean: text().notNull(),
    chainId: uuid()
      .notNull()
      .references(() => chains.id, { onDelete: 'restrict' }),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'restrict' }),
    /** Строка, из которой привязали: оттуда берутся поля аналога (бренд, фасовка). */
    sourceRowId: uuid().references(() => taskRows.id, { onDelete: 'set null' }),
    boundBy: userRef('set null'),
    boundAt: timestamptz().notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('scan_ean_bindings_key_uq').on(t.ean, t.chainId, t.regionId),
    index('scan_ean_bindings_sku_idx').on(t.skuId),
    check(
      'scan_ean_bindings_ean_chk',
      sql`${t.ean} ~ '^([0-9]{8}|[0-9]{13})$'`,
    ),
  ],
);
