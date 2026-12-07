import { z } from 'zod';
import { SystemParameterType } from '../../common/enums';
import {
  E164_PHONE_PATTERN,
  TIME_OF_DAY_PATTERN,
} from '../../database/schema/constraints';
import {
  PARAMETER_STRING_MAX_LENGTH,
  ParameterFormat,
  type ParameterMetadata,
} from './parameter-metadata.types';

/** Почему значение параметра не принято (`details.reason` ошибки `PARAMETER_VALUE_INVALID`). */
export enum ParameterViolation {
  TypeMismatch = 'type_mismatch',
  BelowMin = 'below_min',
  AboveMax = 'above_max',
  InvalidFormat = 'invalid_format',
  TooLong = 'too_long',
  /** Нарушена связь с другим параметром (напоминание не меньше таймаута). */
  Relation = 'relation',
}

const TIME_OF_DAY = new RegExp(TIME_OF_DAY_PATTERN);
const E164_PHONE = new RegExp(E164_PHONE_PATTERN);
const EMAIL = z.email();

function checkRange(
  value: number,
  metadata: ParameterMetadata,
): ParameterViolation | null {
  if (metadata.min !== null && value < metadata.min) {
    return ParameterViolation.BelowMin;
  }
  if (metadata.max !== null && value > metadata.max) {
    return ParameterViolation.AboveMax;
  }
  return null;
}

function checkString(
  value: string,
  metadata: ParameterMetadata,
): ParameterViolation | null {
  if (value.length > PARAMETER_STRING_MAX_LENGTH) {
    return ParameterViolation.TooLong;
  }
  // Пустая строка у контактов означает «взять из учётной записи суперадмина».
  if (value === '' || metadata.format === null) {
    return null;
  }
  const valid =
    metadata.format === ParameterFormat.Email
      ? EMAIL.safeParse(value).success
      : E164_PHONE.test(value);
  return valid ? null : ParameterViolation.InvalidFormat;
}

/**
 * Проверка нового значения параметра по типу (`system_parameters.value_type`)
 * и ограничениям описания: диапазон для чисел, формат для строк. `null` — значение годится.
 */
export function findParameterViolation(
  valueType: SystemParameterType,
  metadata: ParameterMetadata,
  value: unknown,
): ParameterViolation | null {
  switch (valueType) {
    case SystemParameterType.Integer:
      return typeof value === 'number' && Number.isInteger(value)
        ? checkRange(value, metadata)
        : ParameterViolation.TypeMismatch;
    case SystemParameterType.Decimal:
      return typeof value === 'number' && Number.isFinite(value)
        ? checkRange(value, metadata)
        : ParameterViolation.TypeMismatch;
    case SystemParameterType.Boolean:
      return typeof value === 'boolean'
        ? null
        : ParameterViolation.TypeMismatch;
    case SystemParameterType.TimeOfDay:
      return typeof value === 'string' && TIME_OF_DAY.test(value)
        ? null
        : ParameterViolation.InvalidFormat;
    case SystemParameterType.String:
      return typeof value === 'string'
        ? checkString(value, metadata)
        : ParameterViolation.TypeMismatch;
  }
}
