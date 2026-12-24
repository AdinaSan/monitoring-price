import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgSequence,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { SkuSource } from '../../common/enums';
import { quantity } from './columns.helpers';
import { MANUAL_SKU_CODE_PREFIX, sqlText } from './constraints';
import { archivableColumns } from './entity-columns';
import {
  packUnitEnum,
  productGroupEnum,
  skuSetEnum,
  skuSourceEnum,
} from './enums';

/**
 * Категории товаров (ТЗ, раздел 9): код SAP, название, группа для разрезов PI.
 * Группа может быть не задана (в текущих Excel она известна не для всех SKU).
 */
export const categories = pgTable(
  'categories',
  {
    ...archivableColumns(),
    sapCode: text(),
    nameRu: text().notNull(),
    nameUz: text(),
    nameEn: text(),
    productGroup: productGroupEnum(),
  },
  (t) => [uniqueIndex('categories_sap_code_uq').on(t.sapCode)],
);

/** Номер для кода ручного SKU: `M-` + номер с ведущими нулями (BE-2.03). */
export const skuManualCodeSeq = pgSequence('sku_manual_code_seq');

/**
 * Справочник SKU (ТЗ, раздел 9; до 5 000 записей, раздел 12).
 * `code` — код SAP (`101010102-00005`) или ручной M-код; уникален навсегда (и среди архивных),
 * потому что по нему сопоставляются загрузки xlsx и история.
 */
export const skus = pgTable(
  'skus',
  {
    ...archivableColumns(),
    code: text().notNull(),
    source: skuSourceEnum().notNull(),
    name: text().notNull(),
    categoryId: uuid().references(() => categories.id, {
      onDelete: 'restrict',
    }),
    brand: text(),
    /** Фасовка: количество в единицах pack_unit (1.5 л, 900 г); для весового — 1 кг. */
    packQty: quantity(),
    packUnit: packUnitEnum(),
    /** «Что искать» — спецификация от КМ для оператора (ТЗ, раздел 4). */
    spec: text(),
    /** Заводской штрихкод EAN (сканер — этап 2). */
    ean: text(),
    /** Номер категории (колонка «КМ» в Excel, ответ заказчика 23.12.2026). */
    kmNumber: integer(),
    /** Наборы SKU (колонка «Набор»: KVI, SKVI, TOP, First Price) — состав регулярных корзин (Q-61). */
    sets: skuSetEnum()
      .array()
      .notNull()
      .default(sql`'{}'`),
  },
  (t) => [
    uniqueIndex('skus_code_uq').on(t.code),
    index('skus_category_idx').on(t.categoryId),
    index('skus_ean_idx').on(t.ean),
    index('skus_sets_idx').using('gin', t.sets),
    check(
      'skus_manual_code_chk',
      sql`(${t.source} = ${sqlText(SkuSource.Manual)}) = (${t.code} like ${sqlText(`${MANUAL_SKU_CODE_PREFIX}%`)})`,
    ),
    check(
      'skus_pack_chk',
      sql`(${t.packQty} is null) = (${t.packUnit} is null) and (${t.packQty} is null or ${t.packQty} > 0)`,
    ),
  ],
);
