import { SystemParameterKey } from '../../common/enums';
import { CORE_PARAMETER_METADATA } from './parameter-metadata.core';
import { REST_PARAMETER_METADATA } from './parameter-metadata.rest';
import type { ParameterMetadata } from './parameter-metadata.types';

/**
 * Описания всех параметров системы для экрана «Параметры»: названия RU/UZ/EN, группа, единица,
 * допустимый диапазон. Ключи и значения по умолчанию — `SystemParameterKey` и сид
 * (`system-parameters.data.ts`); `Record` не даёт забыть новый ключ.
 */
export const PARAMETER_METADATA: Readonly<
  Record<SystemParameterKey, ParameterMetadata>
> = { ...CORE_PARAMETER_METADATA, ...REST_PARAMETER_METADATA };

/** Пары «меньше → больше»: значение первого параметра должно быть строго меньше второго. */
export const PARAMETER_LESS_THAN: readonly (readonly [
  SystemParameterKey,
  SystemParameterKey,
])[] = [
  [
    SystemParameterKey.LockReminderMinutes,
    SystemParameterKey.LockTimeoutMinutes,
  ],
];
