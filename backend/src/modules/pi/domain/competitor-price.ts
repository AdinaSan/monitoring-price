import {
  ChainKind,
  PromoIndexRule,
  RowAvailability,
  RowStatus,
} from '../../../common/enums';
import type { PiSourceRow } from './pi-source-row';

/** Цена в 2 раза и больше (или вдвое меньше) нашей — в PI только после проверки офиса (Q-41). */
export const PI_OUTLIER_RATIO = 2;

export interface CompetitorPrice {
  /** Цена конкурента для сравнения; null — товара нет или цену не берём. */
  price: number | null;
  /** Цена на полке, приведённая к нашей фасовке (без правил промо). */
  perOurPack: number | null;
  /** Цена отличается от нашей в 2+ раза и ещё не проверена офисом: в PI не идёт. */
  pendingCheck: boolean;
}

/**
 * Цена конкурента для PI по правилам ТЗ (Q-41, Q-44):
 * - нет в наличии или не отмечено — нет цены;
 * - базар — средняя из «от–до»; аналог и другая фасовка — пересчёт на нашу фасовку;
 * - промо с правилом `count`: «N+M» — цена за штуку (× N/(N+M)), цена по карте — вместо цены на полке;
 *   `exclude` и `separate` — механика не учитывается, в PI цена на полке;
 * - цена в 2+ раза от нашей — только после проверки офиса.
 */
export function competitorPrice(row: PiSourceRow): CompetitorPrice {
  const perOurPack = basePrice(row);
  if (perOurPack === null || perOurPack <= 0) {
    return { price: null, perOurPack, pendingCheck: false };
  }
  const price = withPromo(row, perOurPack);
  const pendingCheck =
    isOutlier(price, row.ourPrice) && row.rowStatus !== RowStatus.OfficeChecked;
  return { price: pendingCheck ? null : price, perOurPack, pendingCheck };
}

function basePrice(row: PiSourceRow): number | null {
  if (
    row.availability !== RowAvailability.InStock &&
    row.availability !== RowAvailability.Analog
  ) {
    return null;
  }
  if (row.chainKind === ChainKind.Bazaar && row.isBazaarRange) {
    return row.bazaarAvgPrice;
  }
  return row.pricePerOurPack ?? row.shelfPrice;
}

function withPromo(row: PiSourceRow, perOurPack: number): number {
  const rule = row.promo;
  if (
    !row.isPromo ||
    rule === null ||
    rule.indexRule !== PromoIndexRule.Count
  ) {
    return perOurPack;
  }
  if (rule.paidQty !== null && rule.freeQty !== null && rule.paidQty > 0) {
    return (perOurPack * rule.paidQty) / (rule.paidQty + rule.freeQty);
  }
  if (row.cardPrice !== null && row.shelfPrice !== null && row.shelfPrice > 0) {
    return (row.cardPrice * perOurPack) / row.shelfPrice;
  }
  return perOurPack;
}

function isOutlier(price: number, ourPrice: number | null): boolean {
  if (ourPrice === null || ourPrice <= 0) return false;
  const ratio = price / ourPrice;
  return ratio >= PI_OUTLIER_RATIO || ratio <= 1 / PI_OUTLIER_RATIO;
}
