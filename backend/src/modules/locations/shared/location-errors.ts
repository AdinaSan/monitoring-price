import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ErrorDetails } from '../../../common/dto/error-response.dto';
import { uniqueViolationConstraint } from '../../../database/pg-errors';

/** Сущность в `details` ошибок справочников. */
export enum LocationEntity {
  Region = 'region',
  City = 'city',
  Chain = 'chain',
  Store = 'store',
  OurStore = 'our_store',
}

export const notFound = (): DomainException =>
  new DomainException(ErrorCode.NOT_FOUND);

export const archivedError = (
  entity: LocationEntity,
  id: string,
): DomainException =>
  new DomainException(ErrorCode.LOCATION_ARCHIVED, { entity, id });

export const inUseError = (
  entity: LocationEntity,
  counts: Record<string, number>,
): DomainException =>
  new DomainException(ErrorCode.LOCATION_IN_USE, { entity, ...counts });

export interface UniqueRule {
  /** Имя уникального индекса в БД. */
  constraint: string;
  code: ErrorCode;
  details: ErrorDetails;
}

/**
 * Нарушение уникального индекса (гонка двух запросов) → 409 по таблице правил;
 * любая другая ошибка возвращается как есть: `throw mapUniqueViolation(error, rules)`.
 */
export function mapUniqueViolation(
  error: unknown,
  rules: readonly UniqueRule[],
): unknown {
  const violated = uniqueViolationConstraint(error);
  const rule = rules.find((candidate) => candidate.constraint === violated);
  return rule === undefined
    ? error
    : new DomainException(rule.code, rule.details, { cause: error });
}

/** Условие LIKE: спецсимволы экранируются. */
export const likePattern = (value: string): string =>
  `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
