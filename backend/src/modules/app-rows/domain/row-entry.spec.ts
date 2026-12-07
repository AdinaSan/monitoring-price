import { RowAvailability, RowStatus, RowWarning } from '../../../common/enums';
import {
  EMPTY_ROW_EXTRAS,
  type RowState,
} from '../../row-history/row-snapshot';
import { actualRowState, enteredRowState } from './row-entry';

const THRESHOLDS = { deviationPercent: 30, extraZeroRatio: 2 };
const CURRENT: RowState = {
  ...EMPTY_ROW_EXTRAS,
  status: RowStatus.NotMarked,
  availability: null,
  shelfPrice: null,
  regularPrice: null,
  isPromo: false,
  comment: 'старый',
  warnings: [],
};
const IN = RowAvailability.InStock;

describe('row entry (BE-3.05)', () => {
  it('marks a price ×10 of the previous as attention with both warnings', () => {
    const state = enteredRowState(
      CURRENT,
      { availability: IN, shelfPrice: 145_000 },
      { previousShelfPrice: 14_500, ourPrice: null },
      THRESHOLDS,
    );
    expect(state).toMatchObject({
      status: RowStatus.Attention,
      shelfPrice: 145_000,
      regularPrice: null,
      isPromo: false,
      comment: 'старый',
      warnings: [RowWarning.PriceDeviation, RowWarning.ExtraZero],
    });
  });

  it('detects promo when the shelf price is below the regular one', () => {
    const state = enteredRowState(
      CURRENT,
      {
        availability: IN,
        shelfPrice: 14_500,
        regularPrice: 16_900,
        comment: '',
      },
      { previousShelfPrice: null, ourPrice: null },
      THRESHOLDS,
    );
    expect(state).toMatchObject({
      status: RowStatus.Entered,
      isPromo: true,
      comment: null,
      warnings: [],
    });
  });

  it('clears prices and warnings when out of stock', () => {
    const entered = {
      ...CURRENT,
      shelfPrice: 1,
      warnings: [RowWarning.ExtraZero],
    };
    expect(
      enteredRowState(
        entered,
        { availability: RowAvailability.OutOfStock, shelfPrice: 9_000 },
        { previousShelfPrice: 14_500, ourPrice: null },
        THRESHOLDS,
      ),
    ).toMatchObject({
      status: RowStatus.Entered,
      availability: RowAvailability.OutOfStock,
      shelfPrice: null,
      regularPrice: null,
      warnings: [],
    });
  });

  it('copies the previous prices for «actual»', () => {
    expect(
      actualRowState(CURRENT, { shelfPrice: 14_500, regularPrice: 16_900 }),
    ).toMatchObject({
      status: RowStatus.Actual,
      availability: IN,
      shelfPrice: 14_500,
      regularPrice: 16_900,
      isPromo: true,
      warnings: [],
    });
  });
});
