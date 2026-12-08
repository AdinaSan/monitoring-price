import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { RowStatus } from '../../common/enums';
import {
  derivedPriceSum,
  priceSum,
  quantity,
  timestamptz,
} from './columns.helpers';
import { INITIAL_ROW_VERSION, PERCENT, sqlNumber } from './constraints';
import { baseColumns, userRef } from './entity-columns';
import {
  packUnitEnum,
  rowAvailabilityEnum,
  rowStatusEnum,
  rowWarningEnum,
} from './enums';
import { basketItems } from './basket-versions';
import { skus } from './catalog';
import { promoTypes } from './promo';
import { stores } from './stores';
import { tasks } from './tasks';

/** Скидка промо, %: до 2 знаков после запятой. */
const DISCOUNT_PERCENT = { precision: 5, scale: 2 } as const;

/**
 * Строка задания — SKU в маркете в волне (ТЗ, разделы 4, 7, 9: row). Цены — целые сум за упаковку.
 * `version` — оптимистическая блокировка: каждое изменение +1, PATCH с устаревшей версией → 409
 * (два менеджера правят одну строку, AD-5.05; офлайн-конфликт, BE-4.06).
 * store_id и sku_id копируются при генерации: история цен по SKU в маркете без join'ов
 * (прошлая цена для предупреждений, панель SKU в проверке).
 */
export const taskRows = pgTable(
  'task_rows',
  {
    ...baseColumns(),
    taskId: uuid()
      .notNull()
      .references(() => tasks.id, { onDelete: 'restrict' }),
    basketItemId: uuid()
      .notNull()
      .references(() => basketItems.id, { onDelete: 'restrict' }),
    skuId: uuid()
      .notNull()
      .references(() => skus.id, { onDelete: 'restrict' }),
    storeId: uuid()
      .notNull()
      .references(() => stores.id, { onDelete: 'restrict' }),
    status: rowStatusEnum().notNull().default(RowStatus.NotMarked),
    availability: rowAvailabilityEnum(),
    /** Цена на полке за упаковку (с акцией, если есть), сум. */
    shelfPrice: priceSum(),
    /** Регулярная цена (без акции), сум. */
    regularPrice: priceSum(),
    /** Промо определено: цена на полке ниже регулярной или выбран тип промо. */
    isPromo: boolean().notNull().default(false),
    promoTypeId: uuid().references(() => promoTypes.id, {
      onDelete: 'restrict',
    }),
    promoDiscountPercent: numeric({ ...DISCOUNT_PERCENT, mode: 'number' }),
    /** «Акция до» с ценника. */
    promoUntil: date({ mode: 'string' }),
    /** Описание механики для типа «Другое». */
    promoNote: text(),
    /** Цена по карте магазина, сум (Q-44); в PI — по правилу типа промо «Цена по карте». */
    cardPrice: priceSum(),
    analogBrand: text(),
    analogDescription: text(),
    /** Фасовка аналога на полке в единицах analog_pack_unit (900 г). */
    analogPackQty: quantity(),
    analogPackUnit: packUnitEnum(),
    /** Цена аналога, пересчитанная на нашу фасовку, сум (900 г за 29 900 → 33 222,22 за 1 кг). */
    pricePerOurPack: derivedPriceSum(),
    /** Базар: указан диапазон цен (ТЗ, раздел 4). */
    isBazaarRange: boolean().notNull().default(false),
    bazaarMinPrice: priceSum(),
    bazaarMaxPrice: priceSum(),
    /** Средняя из диапазона — идёт в PI, сум. */
    bazaarAvgPrice: derivedPriceSum(),
    comment: text(),
    warnings: rowWarningEnum()
      .array()
      .notNull()
      .default(sql`'{}'`),
    enteredBy: userRef('set null'),
    enteredAt: timestamptz(),
    /** Менеджер, принявший строку («Проверено офисом»). */
    reviewedBy: userRef('set null'),
    reviewedAt: timestamptz(),
    /** Пришло из офлайн-очереди после истечения блокировки и конфликтовало с офисом. */
    offlineConflictAt: timestamptz(),
    version: integer().notNull().default(INITIAL_ROW_VERSION),
  },
  (t) => [
    unique('task_rows_task_sku_uq').on(t.taskId, t.skuId),
    index('task_rows_task_status_idx').on(t.taskId, t.status),
    index('task_rows_sku_store_idx').on(t.skuId, t.storeId, t.createdAt),
    index('task_rows_reviewed_by_idx').on(t.reviewedBy),
    /** Статистика оператора (BE-5.13): его отметки за период. */
    index('task_rows_entered_by_idx').on(t.enteredBy, t.enteredAt),
    /**
     * Строки с типом промо (BE-6.03): «тип использован — удалить нельзя» и проверка внешнего
     * ключа при удалении типа без чтения всей task_rows. Частичный — промо-строк мало.
     */
    index('task_rows_promo_type_idx')
      .on(t.promoTypeId)
      .where(sql`${t.promoTypeId} is not null`),
    check(
      'task_rows_prices_chk',
      sql`(${t.shelfPrice} is null or ${t.shelfPrice} > 0) and (${t.regularPrice} is null or ${t.regularPrice} > 0)`,
    ),
    check(
      'task_rows_bazaar_chk',
      sql`${t.bazaarMinPrice} is null or ${t.bazaarMaxPrice} is null or (${t.bazaarMinPrice} > 0 and ${t.bazaarMinPrice} <= ${t.bazaarMaxPrice})`,
    ),
    check(
      'task_rows_discount_chk',
      sql`${t.promoDiscountPercent} is null or ${t.promoDiscountPercent} between ${sqlNumber(PERCENT.min)} and ${sqlNumber(PERCENT.max)}`,
    ),
    check(
      'task_rows_analog_pack_chk',
      sql`(${t.analogPackQty} is null) = (${t.analogPackUnit} is null) and (${t.analogPackQty} is null or ${t.analogPackQty} > 0)`,
    ),
    check('task_rows_version_chk', sql`${t.version} > 0`),
  ],
);
