import { PromoInputField } from '../../common/enums';
import {
  perUnitShelfPrice,
  validateBundle,
  validateInputFields,
} from './promo-rules';

describe('validateBundle', () => {
  it('accepts no bundle and a valid N+M', () => {
    expect(validateBundle({ paidQty: null, freeQty: null })).toEqual([]);
    expect(validateBundle({ paidQty: 2, freeQty: 1 })).toEqual([]);
  });

  it('requires both quantities together', () => {
    expect(validateBundle({ paidQty: 1, freeQty: null })[0]?.path).toBe(
      'free_qty',
    );
    expect(validateBundle({ paidQty: null, freeQty: 1 })[0]?.path).toBe(
      'paid_qty',
    );
  });

  it('rejects zero, fractions and too large values', () => {
    expect(validateBundle({ paidQty: 0, freeQty: 1 })[0]?.path).toBe(
      'paid_qty',
    );
    expect(validateBundle({ paidQty: 1, freeQty: 1.5 })[0]?.path).toBe(
      'free_qty',
    );
    expect(validateBundle({ paidQty: 100, freeQty: 1 })).toHaveLength(1);
  });
});

describe('validateInputFields', () => {
  it('rejects duplicates', () => {
    expect(validateInputFields([PromoInputField.PromoUntil])).toEqual([]);
    expect(
      validateInputFields([
        PromoInputField.PromoUntil,
        PromoInputField.PromoUntil,
      ]),
    ).toHaveLength(1);
  });
});

describe('perUnitShelfPrice', () => {
  it('prices N+M per unit (1+1 at 14 000 is 7 000)', () => {
    expect(perUnitShelfPrice(14_000, { paidQty: 1, freeQty: 1 })).toBe(7000);
    expect(perUnitShelfPrice(15_000, { paidQty: 2, freeQty: 1 })).toBe(10_000);
    expect(perUnitShelfPrice(9000, { paidQty: null, freeQty: null })).toBe(
      9000,
    );
  });
});
