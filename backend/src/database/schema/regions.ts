import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './columns.helpers';
import { archivableColumns, userRef } from './entity-columns';
import { users } from './users';

/**
 * Регионы Узбекистана (ТЗ, раздел 9). Менеджер видит только свои регионы (раздел 2).
 * `code` — ISO 3166-2:UZ, ключ идемпотентного сида.
 */
export const regions = pgTable('regions', {
  ...archivableColumns(),
  code: text().notNull().unique('regions_code_uq'),
  nameRu: text().notNull(),
  nameUz: text().notNull(),
  nameEn: text().notNull(),
  /** Порядок в списках и фильтрах: г. Ташкент первым. */
  sortOrder: integer().notNull().default(0),
});

/** Города региона; маркеты привязаны к городу, регион маркета — через город. */
export const cities = pgTable(
  'cities',
  {
    ...archivableColumns(),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    nameRu: text().notNull(),
    /** Переводы необязательны: при отсутствии показываем nameRu. */
    nameUz: text(),
    nameEn: text(),
  },
  (t) => [
    uniqueIndex('cities_region_name_active_uq')
      .on(t.regionId, t.nameRu)
      .where(sql`${t.archivedAt} is null`),
  ],
);

/**
 * Регионы пользователя (ТЗ, раздел 9: user.region_ids[]). Для менеджера — зона видимости,
 * для оператора — регионы, где он работает. Суперадмин видит все регионы без записей здесь.
 */
export const userRegions = pgTable(
  'user_regions',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.regionId] }),
    index('user_regions_region_idx').on(t.regionId),
  ],
);
