import { Test } from '@nestjs/testing';
import { SystemParameterKey } from '../../common/enums';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock } from '../../common/time/clock';
import { PARAMETERS_CACHE_TTL_MS } from './parameter-definitions';
import {
  ParametersRepository,
  type StoredParameter,
} from './parameters.repository';
import { ParametersService } from './parameters.service';

async function setup(rows: StoredParameter[]) {
  const clock = new FakeClock();
  const findAll = jest.fn(() => Promise.resolve(rows));
  const moduleRef = await Test.createTestingModule({
    providers: [
      ParametersService,
      { provide: ParametersRepository, useValue: { findAll } },
      { provide: Clock, useValue: clock },
    ],
  }).compile();
  return { service: moduleRef.get(ParametersService), findAll, clock };
}

describe('ParametersService', () => {
  it('reads stored values with their type', async () => {
    const { service } = await setup([
      { key: SystemParameterKey.LoginMaxFailedAttempts, value: 7 },
      { key: SystemParameterKey.SuperadminContactName, value: 'Азиз' },
      { key: SystemParameterKey.FreeStoreChoiceEnabled, value: true },
    ]);

    await expect(
      service.getInteger(SystemParameterKey.LoginMaxFailedAttempts),
    ).resolves.toBe(7);
    await expect(
      service.getString(SystemParameterKey.SuperadminContactName),
    ).resolves.toBe('Азиз');
    await expect(
      service.getBoolean(SystemParameterKey.FreeStoreChoiceEnabled),
    ).resolves.toBe(true);
  });

  it('falls back to seed defaults and unseeded defaults', async () => {
    const { service } = await setup([]);

    await expect(
      service.getInteger(SystemParameterKey.LoginLockoutMinutes),
    ).resolves.toBe(15);
    await expect(
      service.getInteger(SystemParameterKey.PasswordMinLength),
    ).resolves.toBe(12);
  });

  it('rejects a value of the wrong type', async () => {
    const { service } = await setup([
      { key: SystemParameterKey.LoginLockoutMinutes, value: 'soon' },
    ]);

    await expect(
      service.getInteger(SystemParameterKey.LoginLockoutMinutes),
    ).rejects.toThrow(TypeError);
  });

  it('caches values for the TTL and reloads afterwards', async () => {
    const { service, findAll, clock } = await setup([]);

    await Promise.all([
      service.getInteger(SystemParameterKey.LoginLockoutMinutes),
      service.getInteger(SystemParameterKey.LoginMaxFailedAttempts),
    ]);
    expect(findAll).toHaveBeenCalledTimes(1);

    clock.advance(PARAMETERS_CACHE_TTL_MS);
    await service.getInteger(SystemParameterKey.LoginLockoutMinutes);
    expect(findAll).toHaveBeenCalledTimes(2);

    service.invalidate();
    await service.getInteger(SystemParameterKey.LoginLockoutMinutes);
    expect(findAll).toHaveBeenCalledTimes(3);
  });
});
