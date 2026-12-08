import { ChainKind } from '../../../common/enums';
import { MS_PER_WEEK } from '../../analytics/domain/period-weeks';
import type { PromoMechanic, PromoObservation } from './promo-observation';

/** Данные юнит-тестов истории промо: неделя 1 стартует 5 октября 2026. */
const FIRST_WEEK_START = Date.UTC(2026, 9, 4, 19);
const FIRST_WEEK = 41;

export const DISCOUNT_MECHANIC: PromoMechanic = {
  id: 'discount',
  code: 'discount_percent',
  nameRu: 'Скидка %',
  nameUz: 'Chegirma %',
  nameEn: 'Discount %',
  paidQty: null,
  freeQty: null,
};

export const ONE_PLUS_ONE: PromoMechanic = {
  ...DISCOUNT_MECHANIC,
  id: 'one-plus-one',
  code: 'one_plus_one',
  paidQty: 1,
  freeQty: 1,
};

/** Наблюдение маркета `store` сети `chain` на неделе `week` (0 — первая неделя). */
export function observation(
  week: number,
  overrides: Partial<PromoObservation> = {},
): PromoObservation {
  return {
    storeId: 'havas-1',
    storeName: 'Havas Юнусабад',
    chainId: 'havas',
    chainName: 'Havas',
    chainKind: ChainKind.Chain,
    regionId: 'tashkent',
    week: {
      isoYear: 2026,
      number: FIRST_WEEK + week,
      startsAt: new Date(FIRST_WEEK_START + week * MS_PER_WEEK),
    },
    isPromo: false,
    mechanic: null,
    shelfPrice: 14_900,
    regularPrice: null,
    cardPrice: null,
    discountPercent: null,
    promoUntil: null,
    note: null,
    ...overrides,
  };
}

/** Акция «Скидка %»: 12 690 при регулярной 14 900. */
export function discounted(
  week: number,
  overrides: Partial<PromoObservation> = {},
): PromoObservation {
  return observation(week, {
    isPromo: true,
    mechanic: DISCOUNT_MECHANIC,
    shelfPrice: 12_690,
    regularPrice: 14_900,
    ...overrides,
  });
}
