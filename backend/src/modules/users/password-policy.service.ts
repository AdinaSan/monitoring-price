import { Injectable } from '@nestjs/common';
import { LOGIN_LIMITS } from '../../common/constants/auth.constants';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { SystemParameterKey } from '../../common/enums';
import { ParametersService } from '../parameters/parameters.service';

/** Нарушение политики паролей — в `details.violations`. */
export enum PasswordViolation {
  TooShort = 'too_short',
  TooLong = 'too_long',
  SameAsLogin = 'same_as_login',
}

export interface PasswordPolicy {
  minLength: number;
  maxLength: number;
}

/** Проверка пароля по политике (чистая функция для тестов). */
export function findPasswordViolations(
  password: string,
  login: string,
  policy: PasswordPolicy,
): PasswordViolation[] {
  const violations: PasswordViolation[] = [];
  if (password.length < policy.minLength) {
    violations.push(PasswordViolation.TooShort);
  }
  if (password.length > policy.maxLength) {
    violations.push(PasswordViolation.TooLong);
  }
  if (password.toLowerCase() === login.toLowerCase()) {
    violations.push(PasswordViolation.SameAsLogin);
  }
  return violations;
}

/**
 * Политика паролей офиса (TODO(Q-32)): длина не меньше `password_min_length` (12),
 * не больше 128, не совпадает с логином. Без требований к составу и без периодической смены (NIST).
 */
@Injectable()
export class PasswordPolicyService {
  constructor(private readonly parameters: ParametersService) {}

  /** 422 `PASSWORD_POLICY_VIOLATION` с `details: { violations, min_length, max_length }`. */
  async assertValid(password: string, login: string): Promise<void> {
    const policy: PasswordPolicy = {
      minLength: await this.parameters.getInteger(
        SystemParameterKey.PasswordMinLength,
      ),
      maxLength: LOGIN_LIMITS.PASSWORD_MAX_LENGTH,
    };
    const violations = findPasswordViolations(password, login, policy);
    if (violations.length > 0) {
      throw new DomainException(ErrorCode.PASSWORD_POLICY_VIOLATION, {
        violations,
        min_length: policy.minLength,
        max_length: policy.maxLength,
      });
    }
  }
}
