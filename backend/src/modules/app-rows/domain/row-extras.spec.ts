import { PackUnit, RowAvailability, RowStatus } from '../../../common/enums';
import {
  EMPTY_ROW_EXTRAS,
  type RowState,
} from '../../row-history/row-snapshot';
import { pricePerOurPack } from './pack-conversion';
import { enteredRowState } from './row-entry';

const THRESHOLDS = { deviationPercent: 30, extraZeroRatio: 2 };
const CURRENT: RowState = {
  ...EMPTY_ROW_EXTRAS,
  status: RowStatus.NotMarked,
  availability: null,
  shelfPrice: null,
  regularPrice: null,
  isPromo: false,
  comment: null,
  warnings: [],
};
const KG = { qty: 1, unit: PackUnit.Kilogram };

describe('pack conversion (BE-4.01)', () => {
  it('900 g for 29 900 → 33 222.22 per 1 kg', () => {
    expect(pricePerOurPack(29_900, { qty: 900, unit: PackUnit.Gram }, KG)).toBe(
      33_222.22,
    );
  });
  it('ml ↔ l and different dimensions', () => {
    expect(
      pricePerOurPack(
        10_000,
        { qty: 500, unit: PackUnit.Milliliter },
        { qty: 1, unit: PackUnit.Liter },
      ),
    ).toBe(20_000);
    expect(
      pricePerOurPack(10_000, { qty: 1, unit: PackUnit.Piece }, KG),
    ).toBeNull();
    expect(
      pricePerOurPack(10_000, { qty: 1, unit: PackUnit.Piece }, null),
    ).toBeNull();
  });
});

describe('row entry with S4 details', () => {
  it('analog: per-pack price and warnings against our previous price', () => {
    const state = enteredRowState(
      CURRENT,
      {
        availability: RowAvailability.Analog,
        shelfPrice: 29_900,
        analog: {
          brand: 'Lactel',
          packQty: 900,
          packUnit: PackUnit.Gram,
          description: null,
        },
      },
      { previousShelfPrice: 33_000, ourPrice: null },
      THRESHOLDS,
      KG,
    );
    expect(state.pricePerOurPack).toBe(33_222.22);
    expect(state.analogBrand).toBe('Lactel');
    expect(state.status).toBe(RowStatus.Entered);
  });

  it('bazaar range: shelf price = average, no regular price', () => {
    const state = enteredRowState(
      CURRENT,
      {
        availability: RowAvailability.InStock,
        bazaar: { minPrice: 9_000, maxPrice: 12_001 },
      },
      { previousShelfPrice: null, ourPrice: null },
      THRESHOLDS,
    );
    expect(state.shelfPrice).toBe(10_501);
    expect(state.bazaarAvgPrice).toBe(10_501);
    expect(state.isBazaarRange).toBe(true);
    expect(state.regularPrice).toBeNull();
  });

  it('promo: a chosen promo type marks the row as promo even without a regular price', () => {
    const state = enteredRowState(
      CURRENT,
      {
        availability: RowAvailability.InStock,
        shelfPrice: 7_000,
        promo: {
          typeId: 'promo-1',
          discountPercent: null,
          until: '2027-01-20',
          note: null,
          cardPrice: 6_500,
        },
      },
      { previousShelfPrice: null, ourPrice: null },
      THRESHOLDS,
    );
    expect(state.isPromo).toBe(true);
    expect(state.promoUntil).toBe('2027-01-20');
    expect(state.cardPrice).toBe(6_500);
  });

  it('out of stock clears analog, bazaar and promo', () => {
    const before = enteredRowState(
      CURRENT,
      {
        availability: RowAvailability.InStock,
        bazaar: { minPrice: 1, maxPrice: 2 },
      },
      { previousShelfPrice: null, ourPrice: null },
      THRESHOLDS,
    );
    const state = enteredRowState(
      before,
      { availability: RowAvailability.OutOfStock },
      { previousShelfPrice: null, ourPrice: null },
      THRESHOLDS,
    );
    expect(state).toMatchObject({
      isBazaarRange: false,
      bazaarMinPrice: null,
      isPromo: false,
    });
  });
});
