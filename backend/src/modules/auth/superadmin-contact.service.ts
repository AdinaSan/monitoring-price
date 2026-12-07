import { Injectable } from '@nestjs/common';
import { ParametersService } from '../parameters/parameters.service';
import { SystemParameterKey } from '../../common/enums';
import { AuthUsersRepository } from './auth-users.repository';
import type { SuperadminContact } from './dto/auth-errors.dto';

/**
 * Контакт суперадмина для 403 `AUTH_ACCESS_DENIED` (экран «Нет доступа»).
 * Источник — параметры системы; незаполненное поле (пустая строка) берётся из учётной записи
 * самого давнего активного суперадмина.
 */
@Injectable()
export class SuperadminContactService {
  constructor(
    private readonly parameters: ParametersService,
    private readonly users: AuthUsersRepository,
  ) {}

  async getContact(): Promise<SuperadminContact> {
    const [name, email, phone] = await Promise.all([
      this.parameters.getString(SystemParameterKey.SuperadminContactName),
      this.parameters.getString(SystemParameterKey.SuperadminContactEmail),
      this.parameters.getString(SystemParameterKey.SuperadminContactPhone),
    ]);
    if (name !== '' && email !== '') {
      return { name, email, phone: phone === '' ? null : phone };
    }
    const fallback = await this.users.findFirstActiveSuperadmin();
    return {
      name: name === '' ? (fallback?.fullName ?? '') : name,
      email: email === '' ? (fallback?.email ?? fallback?.login ?? '') : email,
      phone: phone === '' ? (fallback?.phone ?? null) : phone,
    };
  }
}
