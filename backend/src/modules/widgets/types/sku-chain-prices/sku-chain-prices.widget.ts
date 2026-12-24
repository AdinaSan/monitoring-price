import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  countDistinct,
  desc,
  eq,
  inArray,
  max,
  min,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '../../../../database/database.constants';
import type { Database } from '../../../../database/database.types';
import { chains, stores, taskRows, tasks } from '../../../../database/schema';
import type { RegionScope } from '../../../access/region-scope';
import {
  medianOf,
  roundOrNull,
  roundTo,
} from '../../../analytics/domain/numbers';
import { chainRef } from '../../../analytics/dto/analytics-refs.dto';
import {
  averagePrice,
  observedPriceOf,
  pricedRow,
} from '../../../analytics/observed-price';
import { visibleRegion } from '../../../wave-weeks/task-visibility';
import {
  waveIdsOf,
  WidgetWavesService,
} from '../../common/widget-waves.service';
import { WidgetSkusRepository } from '../../common/widget-skus.repository';
import { PRICE_DECIMALS } from '../../domain/price-series';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type {
  SkuChainPricesQuery,
  SkuChainPricesWidgetData,
} from './sku-chain-prices.dto';

/** «Цена SKU по сетям» (BE-7.04): средняя, мин. и макс. цена SKU в каждой сети за волну. */
@Injectable()
export class SkuChainPricesWidget {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly waves: WidgetWavesService,
    private readonly skus: WidgetSkusRepository,
    private readonly empty: EmptyReasonService,
  ) {}

  async load(
    query: SkuChainPricesQuery,
    scope: RegionScope,
  ): Promise<SkuChainPricesWidgetData> {
    const selected = await this.waves.resolve(query, scope);
    const sku = await this.skus.require(query.sku_id);
    const waveIds = waveIdsOf(selected);
    const price = averagePrice();
    const rows =
      waveIds.length === 0
        ? []
        : await this.db
            .select({
              chainId: chains.id,
              chainName: chains.name,
              chainKind: chains.kind,
              price,
              minPrice: min(observedPriceOf()).mapWith(Number),
              maxPrice: max(observedPriceOf()).mapWith(Number),
              stores: countDistinct(taskRows.storeId),
              promoStores:
                sql<number>`count(distinct ${taskRows.storeId}) filter (where ${taskRows.isPromo})`.mapWith(
                  Number,
                ),
            })
            .from(taskRows)
            .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
            .innerJoin(stores, eq(stores.id, taskRows.storeId))
            .innerJoin(chains, eq(chains.id, stores.chainId))
            .where(
              and(
                eq(taskRows.skuId, query.sku_id),
                inArray(tasks.waveId, waveIds),
                visibleRegion(selected.visibility),
                pricedRow(),
              ),
            )
            .groupBy(chains.id, chains.name, chains.kind)
            .orderBy(desc(price), chains.name);
    const round = (value: number) => roundTo(value, PRICE_DECIMALS);
    const emptyReason = await this.empty.of({
      waveIds,
      visibility: selected.visibility,
      hasData: rows.length > 0,
    });
    return {
      type: WidgetType.SkuChainPrices,
      empty_reason: emptyReason,
      sku,
      wave: selected.wave,
      chains: rows.map((row) => ({
        chain: chainRef(row),
        price: round(row.price),
        min_price: round(row.minPrice),
        max_price: round(row.maxPrice),
        stores: row.stores,
        promo_stores: row.promoStores,
      })),
      median_price: roundOrNull(
        medianOf(rows.map((row) => row.price)),
        PRICE_DECIMALS,
      ),
    };
  }
}
