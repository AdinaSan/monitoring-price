import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgTable,
  smallint,
  text,
  unique,
} from 'drizzle-orm/pg-core';
import { archivableColumns } from './entity-columns';
import { metricFormatEnum, metricLevelEnum } from './enums';

/**
 * Справочник метрик (BE-5.17, Q-48): формулы дашбордов, индексов и выгрузки.
 * Стандартные метрики описаны в коде; строка в таблице — правка офиса: пустое поле значит
 * «по умолчанию» (обновится вместе с кодом). Свои метрики хранятся целиком; удаление — архив.
 * `version` растёт при каждой смене действующей формулы — расчёт PI запоминает её (BE-5.18).
 */
export const metrics = pgTable(
  'metrics',
  {
    ...archivableColumns(),
    code: text().notNull(),
    isStandard: boolean().notNull().default(false),
    nameRu: text(),
    nameUz: text(),
    nameEn: text(),
    formula: text(),
    format: metricFormatEnum(),
    decimals: smallint(),
    level: metricLevelEnum(),
    version: integer().notNull().default(1),
  },
  (t) => [
    unique('metrics_code_uq').on(t.code),
    check(
      'metrics_custom_complete_chk',
      sql`${t.isStandard} OR (${t.nameRu} IS NOT NULL AND ${t.nameUz} IS NOT NULL AND ${t.nameEn} IS NOT NULL AND ${t.formula} IS NOT NULL AND ${t.format} IS NOT NULL AND ${t.decimals} IS NOT NULL AND ${t.level} IS NOT NULL)`,
    ),
    check('metrics_version_chk', sql`${t.version} >= 1`),
  ],
);
