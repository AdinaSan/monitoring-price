import { RowWarning } from '../../../common/enums';
import { priceWarnings } from './price-warnings';

const THRESHOLDS = { deviationPercent: 30, extraZeroRatio: 2 };
const PREVIOUS = 14_500;
const BOTH = [RowWarning.PriceDeviation, RowWarning.ExtraZero];
const refs = (
  previousShelfPrice: number | null,
  ourPrice: number | null = null,
) => ({
  previousShelfPrice,
  ourPrice,
});

describe('price warnings (BE-3.06)', () => {
  it.each([
    ['×10 — extra zero and deviation', 145_000, BOTH],
    ['÷10 — extra zero and deviation', 1_450, BOTH],
    ['+35% — deviation only', 19_575, [RowWarning.PriceDeviation]],
    ['−35% — deviation only', 9_425, [RowWarning.PriceDeviation]],
    ['×1.1 — nothing', 15_950, []],
    ['exactly +30% — nothing (strictly greater)', 18_850, []],
    ['×2 — extra zero at the ratio threshold', 29_000, BOTH],
    ['÷2 — extra zero at the ratio threshold', 7_250, BOTH],
    ['same price — nothing', PREVIOUS, []],
  ])('%s', (_name, price, expected) => {
    expect(priceWarnings(price, refs(PREVIOUS), THRESHOLDS)).toEqual(expected);
  });

  it('gives no warnings without a previous price', () => {
    expect(priceWarnings(145_000, refs(null), THRESHOLDS)).toEqual([]);
  });

  it('follows the configured thresholds', () => {
    const strict = { deviationPercent: 5, extraZeroRatio: 1.5 };
    expect(priceWarnings(15_950, refs(PREVIOUS), strict)).toEqual([
      RowWarning.PriceDeviation,
    ]);
    expect(priceWarnings(21_750, refs(PREVIOUS), strict)).toEqual(BOTH);
  });

  describe('far from the Korzinka price (BE-4.12)', () => {
    const OUR = 12_900;

    it.each([
      ['typo ×10 in the first wave', 129_000, [RowWarning.OurPriceGap]],
      ['half of ours', 6_450, [RowWarning.OurPriceGap]],
      ['close to ours', 13_500, []],
      ['just under ×2', 25_799, []],
    ])('%s', (_name, price, expected) => {
      expect(priceWarnings(price, refs(null, OUR), THRESHOLDS)).toEqual(
        expected,
      );
    });

    it('adds to the warnings against the previous price', () => {
      expect(priceWarnings(145_000, refs(PREVIOUS, OUR), THRESHOLDS)).toEqual([
        ...BOTH,
        RowWarning.OurPriceGap,
      ]);
    });
  });
});
