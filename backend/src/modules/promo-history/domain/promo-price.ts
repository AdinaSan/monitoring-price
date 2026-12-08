import { roundTo } from '../../analytics/domain/numbers';
import type { PromoObservation } from './promo-observation';

/** Знаков после запятой: цена за 1 шт в механике N+M (14 000 в 2+1 → 9 333,33), скидка %. */
const PRICE_DECIMALS = 2;
const PERCENT_DECIMALS = 1;
const PERCENT = 100;

export interface PromoPrice {
  /** Акционная цена, сум: для N+M — за 1 шт, для цены по карте — по карте. */
  promoPrice: number | null;
  /** Регулярная цена, сум; для N+M и цены по карте без регулярной — цена на полке. */
  regularPrice: number | null;
  /** Скидка от регулярной цены, %; введённая оператором — как есть. */
  discountPercent: number | null;
}

/**
 * Акционная и регулярная цена и скидка наблюдения (ТЗ §6, «Типы промо»; макет «Промо конкурентов»):
 * скидка считается от регулярной цены; для 1+1 и 2+1 — от цены за 1 шт; для цены по карте —
 * цена по карте к цене на полке. Скидку, введённую оператором (тип «Скидка %»), не пересчитываем.
 */
export function promoPriceOf(observation: PromoObservation): PromoPrice {
  const { shelfPrice, cardPrice, mechanic } = observation;
  if (shelfPrice === null) {
    return {
      promoPrice: null,
      regularPrice: observation.regularPrice,
      discountPercent: observation.discountPercent,
    };
  }
  const paidQty = mechanic?.paidQty ?? null;
  const freeQty = mechanic?.freeQty ?? null;
  let promoPrice = shelfPrice;
  let regularPrice = observation.regularPrice;
  if (paidQty !== null && freeQty !== null && paidQty > 0) {
    promoPrice = (shelfPrice * paidQty) / (paidQty + freeQty);
    regularPrice ??= shelfPrice;
  } else if (cardPrice !== null) {
    promoPrice = cardPrice;
    regularPrice ??= shelfPrice;
  }
  return {
    promoPrice: roundTo(promoPrice, PRICE_DECIMALS),
    regularPrice,
    discountPercent:
      observation.discountPercent ?? discountOf(promoPrice, regularPrice),
  };
}

function discountOf(
  promoPrice: number,
  regularPrice: number | null,
): number | null {
  if (
    regularPrice === null ||
    regularPrice <= 0 ||
    promoPrice >= regularPrice
  ) {
    return null;
  }
  return roundTo((1 - promoPrice / regularPrice) * PERCENT, PERCENT_DECIMALS);
}
