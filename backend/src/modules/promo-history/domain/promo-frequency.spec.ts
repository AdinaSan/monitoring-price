import { ChainKind } from '../../../common/enums';
import { weeksOf } from '../../analytics/domain/period-weeks';
import { buildPromoEpisodes } from './promo-episodes';
import { promoFrequency } from './promo-frequency';
import { PromoCell, promoGrid } from './promo-grid';
import { discounted, observation } from './promo-test-data';

const TODAY = '2026-12-31';
const korzinkaBazaar = {
  chainId: 'chorsu',
  chainName: 'Чорсу',
  chainKind: ChainKind.Bazaar,
  storeId: 'chorsu-1',
};

describe('promoFrequency (BE-7.03)', () => {
  /** Havas: акция в неделях 1–2 и 5 (из 0–6); второй маркет Havas — акция в неделе 3. */
  const observations = [
    observation(0),
    discounted(1),
    discounted(2, { discountPercent: 20 }),
    observation(3),
    observation(4),
    discounted(5),
    observation(6),
    discounted(3, { storeId: 'havas-2', storeName: 'Havas Чиланзар' }),
    observation(0, korzinkaBazaar),
    observation(6, korzinkaBazaar),
  ];
  const episodes = buildPromoEpisodes(observations, TODAY);
  const frequency = promoFrequency(observations, episodes);

  it('counts promo weeks of a chain when any of its stores had a promo', () => {
    const havas = frequency.chains.find(
      (chain) => chain.chain.chainId === 'havas',
    );
    expect(havas).toMatchObject({
      weeksObserved: 7,
      weeksWithPromo: 4,
      promotions: 2,
      averageIntervalWeeks: 4,
      intervals: [4],
    });
  });

  it('keeps chains without promos and sorts chains by name', () => {
    expect(
      frequency.chains.map((chain) => [
        chain.chain.chainName,
        chain.promotions,
      ]),
    ).toEqual([
      ['Havas', 2],
      ['Чорсу', 0],
    ]);
  });

  it('summarises weeks, promotions, interval and the average discount', () => {
    expect(frequency).toMatchObject({
      weeksObserved: 7,
      weeksWithPromo: 4,
      promotions: 2,
      averageIntervalWeeks: 4,
    });
    expect(episodes.map((episode) => episode.discountPercent)).toEqual([
      14.8, 14.8, 20,
    ]);
    expect(frequency.averageDiscountPercent).toBe(16.5);
  });

  it('builds the chain × week grid', () => {
    const weeks = weeksOf(observations.map((item) => item.week));
    expect(promoGrid(observations, weeks)).toEqual([
      expect.objectContaining({
        cells: [
          PromoCell.Regular,
          PromoCell.Promo,
          PromoCell.Promo,
          PromoCell.Promo,
          PromoCell.Regular,
          PromoCell.Promo,
          PromoCell.Regular,
        ],
      }),
      expect.objectContaining({
        cells: [
          PromoCell.Regular,
          PromoCell.None,
          PromoCell.None,
          PromoCell.None,
          PromoCell.None,
          PromoCell.None,
          PromoCell.Regular,
        ],
      }),
    ]);
  });

  it('returns empty numbers without observations', () => {
    expect(promoFrequency([], [])).toEqual({
      weeksObserved: 0,
      weeksWithPromo: 0,
      promotions: 0,
      averageIntervalWeeks: null,
      averageDiscountPercent: null,
      chains: [],
    });
  });
});
