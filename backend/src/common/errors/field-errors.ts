import type { ValidationFieldError } from '../dto/error-response.dto';
import { DomainException } from './domain.exception';
import { ErrorCode } from './error-code.enum';

/** Код причины для бизнес-проверок, которые схема zod выразить не может. */
export const FIELD_ERROR_CUSTOM = 'custom';

export function fieldError(
  path: string,
  message: string,
  code: string = FIELD_ERROR_CUSTOM,
): ValidationFieldError {
  return { path, code, message };
}

/** 422 `VALIDATION_FAILED` с ошибками по полям (как у пайпа валидации). */
export function validationFailed(
  fields: readonly ValidationFieldError[],
): DomainException {
  return new DomainException(ErrorCode.VALIDATION_FAILED, {
    fields: [...fields],
  });
}
