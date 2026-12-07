import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import type {
  ValidationErrorDetails,
  ValidationFieldError,
} from '../dto/error-response.dto';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';

/** Код причины, если библиотека схем не передала свой. */
const FALLBACK_ISSUE_CODE = 'invalid';
const PATH_SEPARATOR = '.';

/**
 * Глобальная валидация входа по Standard Schema (zod 4) — встроенный пайп NestJS 12.
 * Схема задаётся прямо в декораторе параметра: `@Body({ schema: CreateRowSchema })`.
 * Ошибка → 422 VALIDATION_FAILED с details.fields по каждому полю.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    transform: true,
    exceptionFactory: (issues) =>
      new DomainException(
        ErrorCode.VALIDATION_FAILED,
        toValidationDetails(issues),
      ),
  });
}

export function toValidationDetails(
  issues: readonly StandardSchemaV1.Issue[],
): ValidationErrorDetails {
  return { fields: issues.map(toFieldError) };
}

function toFieldError(issue: StandardSchemaV1.Issue): ValidationFieldError {
  const path = (issue.path ?? [])
    .map((segment) =>
      String(typeof segment === 'object' ? segment.key : segment),
    )
    .join(PATH_SEPARATOR);
  const code =
    'code' in issue && typeof issue.code === 'string'
      ? issue.code
      : FALLBACK_ISSUE_CODE;
  return { path, code, message: issue.message };
}
