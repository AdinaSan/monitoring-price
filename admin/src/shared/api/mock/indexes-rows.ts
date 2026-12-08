import type { IndexItemSeed, IndexRow, MockIndexWave } from "./indexes-state";

/**
 * Детерминированные цены конкурентов для индексов мока: у каждой сети свой уровень цен и доля найденных SKU,
 * плюс шум по SKU и небольшой дрейф по неделям — тренд и разрезы выглядят правдоподобно и не меняются от запуска.
 */
interface ChainProfile {
  /** Цена конкурента относительно нашей: 1,08 — конкурент дороже на 8% (наш PI ≈ 0,93). */
  bias: number;
  /** Доля SKU, найденных у сети. */
  found: number;
}

const PROFILES: readonly ChainProfile[] = [
  { bias: 1.08, found: 0.92 },
  { bias: 1.03, found: 0.88 },
  { bias: 1.06, found: 0.85 },
  { bias: 1.12, found: 0.55 },
  { bias: 1.0, found: 0.72 },
  { bias: 0.97, found: 0.66 },
  { bias: 1.01, found: 0.6 },
];
const DEFAULT_PROFILE: ChainProfile = { bias: 1.05, found: 0.8 };

const NOISE = 0.16;
const WEEK_DRIFT = 0.012;
const WEEK_PHASE = 0.9;
const OUR_WEEK_DRIFT = 0.003;
const REFERENCE_WEEK = 49;
const REGION_STEP = 0.015;
const ANALOG_SHARE = 0.08;
const EQUAL_SHARE = 0.05;
const PENDING_SHARE = 0.012;
const PENDING_FACTOR = 2.3;
/** У идущей волны утверждена примерно такая доля маркетов (пар «сеть × регион»). */
const APPROVED_SHARE = 0.6;
const ROUND_TO = 10;

const FNV_OFFSET = 2_166_136_261;
const FNV_PRIME = 16_777_619;
const UINT32 = 4_294_967_296;

/** Псевдослучайное число 0–1 по строке (FNV-1a). */
export function unitHash(text: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return (hash >>> 0) / UINT32;
}

const round = (value: number) => Math.round(value / ROUND_TO) * ROUND_TO;

/** Номер сети из детерминированного id сида (последние цифры). */
function profileOf(chainId: string): { profile: ChainProfile; n: number } {
  const n = Number(chainId.slice(-8));
  return { profile: PROFILES[n - 1] ?? DEFAULT_PROFILE, n };
}

function buildRow(
  source: MockIndexWave,
  regionIndex: number,
  regionId: string,
  chainId: string,
  item: IndexItemSeed,
): IndexRow {
  const { wave } = source;
  const key = `${wave.id}|${regionId}|${chainId}|${item.sku.id}`;
  const h = (salt: string) => unitHash(`${key}|${salt}`);
  const { profile, n } = profileOf(chainId);
  const weekShift = wave.number - REFERENCE_WEEK;
  const ourPrice = round(
    item.ourPrice * (1 + regionIndex * REGION_STEP + weekShift * OUR_WEEK_DRIFT),
  );
  const approved =
    !source.active || unitHash(`${wave.id}|${regionId}|${chainId}|approved`) < APPROVED_SHARE;
  const base: IndexRow = {
    regionId,
    chainId,
    item,
    ourPrice,
    competitorPrice: null,
    analog: false,
    approved,
    pendingCheck: false,
  };
  if (h("found") >= profile.found) return base;
  if (source.wave.source === "collected" && h("pending") < PENDING_SHARE) {
    return { ...base, competitorPrice: round(ourPrice * PENDING_FACTOR), pendingCheck: true };
  }
  if (h("equal") < EQUAL_SHARE) return { ...base, competitorPrice: ourPrice };
  const drift = WEEK_DRIFT * Math.sin(wave.number * WEEK_PHASE + n);
  const factor = profile.bias + drift + (h("noise") - 0.5) * NOISE;
  return {
    ...base,
    competitorPrice: round(ourPrice * factor),
    analog: h("analog") < ANALOG_SHARE,
  };
}

/** Все строки волны: регионы × конкуренты × SKU корзины. */
export function buildIndexRows(
  source: MockIndexWave,
  chainIds: readonly string[],
  items: readonly IndexItemSeed[],
): IndexRow[] {
  return source.regionIds.flatMap((regionId, regionIndex) =>
    chainIds.flatMap((chainId) =>
      items.map((item) => buildRow(source, regionIndex, regionId, chainId, item)),
    ),
  );
}
