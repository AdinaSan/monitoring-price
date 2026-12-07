import { SystemParameterKey, SystemParameterType } from '../../common/enums';
import { PARAMETER_METADATA } from './parameter-metadata';
import { SYSTEM_PARAMETER_DEFAULTS } from '../../database/seeds/data/system-parameters.data';
import {
  findParameterViolation,
  ParameterViolation,
} from './parameter-validation';

const T = SystemParameterType;
const meta = PARAMETER_METADATA;

describe('findParameterViolation', () => {
  it('checks integers against type and range', () => {
    const lock = meta[SystemParameterKey.LockTimeoutMinutes];
    expect(findParameterViolation(T.Integer, lock, 180)).toBeNull();
    expect(findParameterViolation(T.Integer, lock, 1)).toBe(
      ParameterViolation.BelowMin,
    );
    expect(findParameterViolation(T.Integer, lock, 99_999)).toBe(
      ParameterViolation.AboveMax,
    );
    expect(findParameterViolation(T.Integer, lock, 10.5)).toBe(
      ParameterViolation.TypeMismatch,
    );
    expect(findParameterViolation(T.Integer, lock, '180')).toBe(
      ParameterViolation.TypeMismatch,
    );
  });

  it('accepts decimals within range and rejects NaN', () => {
    const ratio = meta[SystemParameterKey.PriceRatioReviewThreshold];
    expect(findParameterViolation(T.Decimal, ratio, 2.5)).toBeNull();
    expect(findParameterViolation(T.Decimal, ratio, 1)).toBe(
      ParameterViolation.BelowMin,
    );
    expect(findParameterViolation(T.Decimal, ratio, Number.NaN)).toBe(
      ParameterViolation.TypeMismatch,
    );
  });

  it('checks booleans and times of day', () => {
    const free = meta[SystemParameterKey.FreeStoreChoiceEnabled];
    const time = meta[SystemParameterKey.ThanksDigestTime];
    expect(findParameterViolation(T.Boolean, free, true)).toBeNull();
    expect(findParameterViolation(T.Boolean, free, 1)).toBe(
      ParameterViolation.TypeMismatch,
    );
    expect(findParameterViolation(T.TimeOfDay, time, '19:30')).toBeNull();
    expect(findParameterViolation(T.TimeOfDay, time, '24:00')).toBe(
      ParameterViolation.InvalidFormat,
    );
  });

  it('checks contact formats and allows empty strings', () => {
    const email = meta[SystemParameterKey.SuperadminContactEmail];
    const phone = meta[SystemParameterKey.SuperadminContactPhone];
    expect(findParameterViolation(T.String, email, '')).toBeNull();
    expect(
      findParameterViolation(T.String, email, 'boss@korzinka.uz'),
    ).toBeNull();
    expect(findParameterViolation(T.String, email, 'boss')).toBe(
      ParameterViolation.InvalidFormat,
    );
    expect(findParameterViolation(T.String, phone, '+998901234567')).toBeNull();
    expect(findParameterViolation(T.String, phone, '901234567')).toBe(
      ParameterViolation.InvalidFormat,
    );
    expect(findParameterViolation(T.String, phone, '+'.padEnd(300, '9'))).toBe(
      ParameterViolation.TooLong,
    );
  });

  it('accepts every seeded default for its own metadata', () => {
    for (const seed of SYSTEM_PARAMETER_DEFAULTS) {
      expect({
        key: seed.key,
        violation: findParameterViolation(
          seed.valueType,
          meta[seed.key],
          seed.value,
        ),
      }).toEqual({ key: seed.key, violation: null });
    }
  });
});
