import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgTable,
  smallint,
  text,
} from 'drizzle-orm/pg-core';
import { archivableColumns } from './entity-columns';
import { promoIndexRuleEnum, promoInputFieldEnum } from './enums';

/**
 * Типы промо (ТЗ, разделы 5, 6, 9; BE-2.11): название на 3 языках, правило индекса,
 * поля ввода оператора, видимость, порядок. `code` — стабильный ключ (сид, импорт, экспорт).
 * Для механик N+M (`1+1`, `2+1`) цена в PI — за 1 шт: shelf × paid / (paid + free).
 */
export const promoTypes = pgTable(
  'promo_types',
  {
    ...archivableColumns(),
    code: text().notNull().unique('promo_types_code_uq'),
    nameRu: text().notNull(),
    nameUz: text().notNull(),
    nameEn: text().notNull(),
    indexRule: promoIndexRuleEnum().notNull(),
    /** Сколько единиц оплачивается в механике N+M (N); null — не N+M. */
    paidQty: smallint(),
    /** Сколько единиц в подарок (M). */
    freeQty: smallint(),
    inputFields: promoInputFieldEnum()
      .array()
      .notNull()
      .default(sql`'{}'`),
    isVisible: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [
    check(
      'promo_types_bundle_chk',
      sql`(${t.paidQty} is null and ${t.freeQty} is null) or (${t.paidQty} > 0 and ${t.freeQty} > 0)`,
    ),
  ],
);
