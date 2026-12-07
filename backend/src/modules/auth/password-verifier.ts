import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DUMMY_PASSWORD_BYTES } from '../../common/constants/auth.constants';
import {
  hashPassword,
  verifyPassword,
} from '../../common/security/password-hasher';

/**
 * Проверка пароля с постоянным временем ответа: для несуществующего логина (или учётной записи
 * без пароля) пароль сверяется с хешем случайной строки — argon2 тратит столько же времени,
 * и по задержке нельзя понять, существует ли логин.
 */
@Injectable()
export class PasswordVerifier {
  private dummyHash: Promise<string> | null = null;

  async verify(
    passwordHash: string | null,
    password: string,
  ): Promise<boolean> {
    if (passwordHash === null) {
      await this.verifyDummy(password);
      return false;
    }
    return verifyPassword(passwordHash, password);
  }

  async verifyDummy(password: string): Promise<void> {
    this.dummyHash ??= hashPassword(
      randomBytes(DUMMY_PASSWORD_BYTES).toString('hex'),
    );
    await verifyPassword(await this.dummyHash, password);
  }
}
