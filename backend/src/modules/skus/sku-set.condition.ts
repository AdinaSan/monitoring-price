import { arrayContains, type SQL, sql } from 'drizzle-orm';
import { SkuSet } from '../../common/enums';
import { skus } from '../../database/schema';
import { SkuSetFilter } from './dto/sku-requests.dto';

/** SKU без единого набора. */
export const WITHOUT_SET: SQL = sql`cardinality(${skus.sets}) = 0`;
/** SKU хотя бы в одном наборе. */
export const WITH_ANY_SET: SQL = sql`cardinality(${skus.sets}) > 0`;

const inSet = (set: SkuSet): SQL => arrayContains(skus.sets, [set]);

const CONDITIONS: Readonly<Record<SkuSetFilter, SQL>> = {
  [SkuSetFilter.Kvi]: inSet(SkuSet.Kvi),
  [SkuSetFilter.Skvi]: inSet(SkuSet.Skvi),
  [SkuSetFilter.Top]: inSet(SkuSet.Top),
  [SkuSetFilter.FirstPrice]: inSet(SkuSet.FirstPrice),
  [SkuSetFilter.None]: WITHOUT_SET,
};

/** Условие SQL для фильтра «Набор» (справочник SKU, цены магазина, продажи). */
export function skuSetCondition(filter: SkuSetFilter): SQL {
  return CONDITIONS[filter];
}
