import { sql } from 'drizzle-orm';
import { check, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { SystemParameterType } from '../../common/enums';
import { createdAt, updatedAt } from './columns.helpers';
import { TIME_OF_DAY_PATTERN, sqlText } from './constraints';
import { updatedBy } from './entity-columns';
import { systemParameterTypeEnum } from './enums';

/**
 * Параметры системы (ТЗ, раздел 5 «Параметры»; BE-2.10): ключ → типизированное значение.
 * Ключи — enum SystemParameterKey (src/common/enums/system-parameter-key.enum.ts),
 * значения по умолчанию задаёт сид. CHECK сверяет тип jsonb с value_type.
 */
export const systemParameters = pgTable(
  'system_parameters',
  {
    key: text().primaryKey(),
    valueType: systemParameterTypeEnum().notNull(),
    value: jsonb().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    updatedBy: updatedBy(),
  },
  (t) => [
    check(
      'system_parameters_value_type_chk',
      sql`case ${t.valueType}
        when ${sqlText(SystemParameterType.Integer)} then jsonb_typeof(${t.value}) = 'number' and (${t.value} #>> '{}')::numeric % 1 = 0
        when ${sqlText(SystemParameterType.Decimal)} then jsonb_typeof(${t.value}) = 'number'
        when ${sqlText(SystemParameterType.Boolean)} then jsonb_typeof(${t.value}) = 'boolean'
        when ${sqlText(SystemParameterType.String)} then jsonb_typeof(${t.value}) = 'string'
        when ${sqlText(SystemParameterType.TimeOfDay)} then jsonb_typeof(${t.value}) = 'string' and (${t.value} #>> '{}') ~ ${sqlText(TIME_OF_DAY_PATTERN)}
        else false end`,
    ),
  ],
);
