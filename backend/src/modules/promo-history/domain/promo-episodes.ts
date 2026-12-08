import type { ChainKind } from '../../../common/enums';
import type { WeekRef } from '../../analytics/domain/period-weeks';
import {
  groupBy,
  oneObservationPerStoreWeek,
  type PromoMechanic,
  type PromoObservation,
} from './promo-observation';
import { promoPriceOf } from './promo-price';

/** Эпизод акции: SKU по акции в одном маркете несколько волн подряд с одной механикой. */
export interface PromoEpisode {
  store: { id: string; name: string };
  chain: { chainId: string; chainName: string; chainKind: ChainKind };
  regionId: string;
  mechanic: PromoMechanic | null;
  note: string | null;
  /** Первая и последняя волна, где увидели акцию. */
  first: WeekRef;
  last: WeekRef;
  /** Сколько волн подряд видели акцию. */
  wavesCount: number;
  /** Самая поздняя дата «Акция до» с ценников эпизода. */
  promoUntil: string | null;
  /** Акция видна в последнем наблюдении маркета и срок с ценника не истёк. */
  ongoing: boolean;
  promoPrice: number | null;
  regularPrice: number | null;
  discountPercent: number | null;
}

/**
 * Эпизоды акций (BE-7.03) по наблюдениям SKU: в каждом маркете — подряд идущие наблюдения
 * с акцией и одной механикой (смена механики — новый эпизод; наблюдение без акции — конец).
 * Волна, где маркет не собрали или товара не было, эпизод не прерывает — о ней ничего не известно.
 * Цены и скидка — по последнему наблюдению эпизода. `today` — `YYYY-MM-DD` в поясе приложения.
 * Порядок: сначала свежие (по последней волне), затем по сети и маркету.
 */
export function buildPromoEpisodes(
  observations: readonly PromoObservation[],
  today: string,
): PromoEpisode[] {
  const episodes: PromoEpisode[] = [];
  const byStore = groupBy(
    oneObservationPerStoreWeek(observations),
    (observation) => observation.storeId,
  );
  for (const storeObservations of byStore.values()) {
    const latest = storeObservations.at(-1);
    let run: PromoObservation[] = [];
    const flush = () => {
      if (run.length > 0) episodes.push(toEpisode(run, latest, today));
      run = [];
    };
    for (const observation of storeObservations) {
      const previous = run.at(-1);
      if (!observation.isPromo) {
        flush();
        continue;
      }
      if (previous !== undefined && !sameMechanic(previous, observation)) {
        flush();
      }
      run.push(observation);
    }
    flush();
  }
  return episodes.sort(
    (a, b) =>
      b.last.startsAt.getTime() - a.last.startsAt.getTime() ||
      a.chain.chainName.localeCompare(b.chain.chainName) ||
      a.store.name.localeCompare(b.store.name),
  );
}

function sameMechanic(a: PromoObservation, b: PromoObservation): boolean {
  return (a.mechanic?.id ?? null) === (b.mechanic?.id ?? null);
}

function toEpisode(
  run: readonly PromoObservation[],
  latest: PromoObservation | undefined,
  today: string,
): PromoEpisode {
  const [first] = run;
  const last = run.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('Empty promo episode');
  }
  const promoUntil = run
    .map((observation) => observation.promoUntil)
    .reduce<string | null>(
      (max, value) =>
        value !== null && (max === null || value > max) ? value : max,
      null,
    );
  return {
    store: { id: last.storeId, name: last.storeName },
    chain: {
      chainId: last.chainId,
      chainName: last.chainName,
      chainKind: last.chainKind,
    },
    regionId: last.regionId,
    mechanic: last.mechanic,
    note: last.note,
    first: first.week,
    last: last.week,
    wavesCount: run.length,
    promoUntil,
    ongoing: last === latest && (promoUntil === null || promoUntil >= today),
    ...promoPriceOf(last),
  };
}
