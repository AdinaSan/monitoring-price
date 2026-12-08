import { buildPromoEpisodes } from './promo-episodes';
import { promoPriceOf } from './promo-price';
import { discounted, observation, ONE_PLUS_ONE } from './promo-test-data';

const TODAY = '2026-11-20';

describe('buildPromoEpisodes (BE-7.03)', () => {
  it('joins consecutive promo waves of a store into one episode', () => {
    const episodes = buildPromoEpisodes(
      [observation(0), discounted(1), discounted(2), observation(3)],
      TODAY,
    );
    expect(episodes).toHaveLength(1);
    expect(episodes[0]).toMatchObject({
      first: { number: 42 },
      last: { number: 43 },
      wavesCount: 2,
      ongoing: false,
      promoPrice: 12_690,
      regularPrice: 14_900,
      discountPercent: 14.8,
    });
  });

  it('starts a new episode when the mechanic changes or after a regular wave', () => {
    const episodes = buildPromoEpisodes(
      [
        discounted(0),
        discounted(1, {
          mechanic: ONE_PLUS_ONE,
          shelfPrice: 14_000,
          regularPrice: null,
        }),
        observation(2),
        discounted(4),
      ],
      TODAY,
    );
    expect(
      episodes.map((episode) => [episode.first.number, episode.wavesCount]),
    ).toEqual([
      [45, 1],
      [42, 1],
      [41, 1],
    ]);
    expect(episodes[1]).toMatchObject({
      promoPrice: 7_000,
      discountPercent: 50,
    });
  });

  it('does not break an episode on a wave without an observation', () => {
    const [episode] = buildPromoEpisodes([discounted(0), discounted(2)], TODAY);
    expect(episode).toMatchObject({
      wavesCount: 2,
      first: { number: 41 },
      last: { number: 43 },
    });
  });

  it('keeps the latest «until» date and marks a running promo as ongoing', () => {
    const [episode] = buildPromoEpisodes(
      [
        discounted(0, { promoUntil: '2026-10-20' }),
        discounted(1, { promoUntil: '2026-11-30' }),
      ],
      TODAY,
    );
    expect(episode).toMatchObject({ promoUntil: '2026-11-30', ongoing: true });
    const [expired] = buildPromoEpisodes(
      [discounted(1, { promoUntil: '2026-11-01' })],
      TODAY,
    );
    expect(expired?.ongoing).toBe(false);
  });

  it('counts one observation per store and week, preferring the promo one', () => {
    const episodes = buildPromoEpisodes(
      [
        observation(0),
        discounted(0),
        observation(0, { storeId: 'havas-2', storeName: 'Havas Чиланзар' }),
      ],
      TODAY,
    );
    expect(episodes.map((episode) => episode.store.id)).toEqual(['havas-1']);
  });
});

describe('promoPriceOf (BE-7.03)', () => {
  it('prices N+M per unit, card price by card and keeps an entered discount', () => {
    expect(
      promoPriceOf(
        discounted(0, {
          mechanic: { ...ONE_PLUS_ONE, paidQty: 2 },
          shelfPrice: 14_000,
          regularPrice: null,
        }),
      ),
    ).toEqual({
      promoPrice: 9_333.33,
      regularPrice: 14_000,
      discountPercent: 33.3,
    });
    expect(
      promoPriceOf(
        discounted(0, {
          cardPrice: 12_990,
          shelfPrice: 14_990,
          regularPrice: null,
        }),
      ),
    ).toEqual({
      promoPrice: 12_990,
      regularPrice: 14_990,
      discountPercent: 13.3,
    });
    expect(
      promoPriceOf(discounted(0, { discountPercent: 20 })).discountPercent,
    ).toBe(20);
    expect(promoPriceOf(discounted(0, { regularPrice: null }))).toEqual({
      promoPrice: 12_690,
      regularPrice: null,
      discountPercent: null,
    });
    expect(
      promoPriceOf(discounted(0, { shelfPrice: null })).promoPrice,
    ).toBeNull();
  });
});
