import type { ChainKind } from '../../../common/enums';
import { type WeekRef, weekKey } from '../../analytics/domain/period-weeks';

/** Механика промо — тип из справочника «Типы промо». */
export interface PromoMechanic {
  id: string;
  code: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
  /** N в механике N+M; null — не N+M. */
  paidQty: number | null;
  freeQty: number | null;
}

/** Наблюдение SKU в маркете в одной волне (строка сбора с ценой). */
export interface PromoObservation {
  storeId: string;
  storeName: string;
  chainId: string;
  chainName: string;
  chainKind: ChainKind;
  regionId: string;
  week: WeekRef;
  isPromo: boolean;
  mechanic: PromoMechanic | null;
  shelfPrice: number | null;
  regularPrice: number | null;
  cardPrice: number | null;
  /** Скидка %, введённая оператором (тип «Скидка %»). */
  discountPercent: number | null;
  /** «Акция до» с ценника, `YYYY-MM-DD`. */
  promoUntil: string | null;
  /** Описание механики для типа «Другое». */
  note: string | null;
}

/**
 * Одно наблюдение на маркет и неделю: SKU бывает в нескольких корзинах одной недели —
 * берём наблюдение с акцией, при равенстве — более позднюю волну. Результат — по маркету и старту.
 */
export function oneObservationPerStoreWeek(
  observations: readonly PromoObservation[],
): PromoObservation[] {
  const byKey = new Map<string, PromoObservation>();
  for (const observation of observations) {
    const key = `${observation.storeId}|${weekKey(observation.week)}`;
    const known = byKey.get(key);
    if (known === undefined || preferred(observation, known)) {
      byKey.set(key, observation);
    }
  }
  return [...byKey.values()].sort(
    (a, b) =>
      a.storeId.localeCompare(b.storeId) ||
      a.week.startsAt.getTime() - b.week.startsAt.getTime(),
  );
}

function preferred(candidate: PromoObservation, known: PromoObservation) {
  if (candidate.isPromo !== known.isPromo) return candidate.isPromo;
  return candidate.week.startsAt > known.week.startsAt;
}

/** Сеть группы наблюдений одной сети. */
export function chainOf(observations: readonly PromoObservation[]): {
  chainId: string;
  chainName: string;
  chainKind: ChainKind;
} {
  const [sample] = observations;
  if (sample === undefined) throw new Error('Empty chain observations');
  return {
    chainId: sample.chainId,
    chainName: sample.chainName,
    chainKind: sample.chainKind,
  };
}

/** Группировка с сохранением порядка. */
export function groupBy<T>(
  items: readonly T[],
  key: (item: T) => string,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const members = groups.get(id);
    if (members) members.push(item);
    else groups.set(id, [item]);
  }
  return groups;
}
