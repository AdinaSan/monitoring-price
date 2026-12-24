import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../../database/database.constants';
import type { Database } from '../../../../database/database.types';
import {
  chains,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../../../database/schema';
import type { RegionScope } from '../../../access/region-scope';
import { chainRef } from '../../../analytics/dto/analytics-refs.dto';
import { toWeekRefDto } from '../../../analytics/dto/period.dto';
import { averagePrice, pricedRow } from '../../../analytics/observed-price';
import {
  periodWaveIds,
  WavePeriodsService,
} from '../../../analytics/wave-periods.service';
import { visibleRegion } from '../../../wave-weeks/task-visibility';
import { WidgetSkusRepository } from '../../common/widget-skus.repository';
import { priceSeries } from '../../domain/price-series';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type {
  SkuPriceHistoryQuery,
  SkuPriceHistoryWidgetData,
} from './sku-price-history.dto';

/** «История цены SKU» (BE-7.04): средняя цена SKU по сетям на каждой неделе периода. */
@Injectable()
export class SkuPriceHistoryWidget {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly periods: WavePeriodsService,
    private readonly skus: WidgetSkusRepository,
    private readonly empty: EmptyReasonService,
  ) {}

  async load(
    query: SkuPriceHistoryQuery,
    scope: RegionScope,
  ): Promise<SkuPriceHistoryWidgetData> {
    const period = await this.periods.resolve(
      {
        weeks: query.weeks,
        regionId: query.region_id,
        basketId: query.basket_id,
      },
      scope,
    );
    const sku = await this.skus.require(query.sku_id);
    const waveIds = periodWaveIds(period);
    const rows =
      waveIds.length === 0
        ? []
        : await this.db
            .select({
              chainId: chains.id,
              chainName: chains.name,
              chainKind: chains.kind,
              isoYear: waves.isoYear,
              number: waves.number,
              price: averagePrice(),
              promo: sql<boolean>`bool_or(${taskRows.isPromo})`,
            })
            .from(taskRows)
            .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
            .innerJoin(waves, eq(waves.id, tasks.waveId))
            .innerJoin(stores, eq(stores.id, taskRows.storeId))
            .innerJoin(chains, eq(chains.id, stores.chainId))
            .where(
              and(
                eq(taskRows.skuId, query.sku_id),
                inArray(tasks.waveId, waveIds),
                visibleRegion(period.visibility),
                query.chain_id === undefined
                  ? undefined
                  : eq(stores.chainId, query.chain_id),
                pricedRow(),
              ),
            )
            .groupBy(
              chains.id,
              chains.name,
              chains.kind,
              waves.isoYear,
              waves.number,
            );
    const emptyReason = await this.empty.of({
      waveIds,
      visibility: period.visibility,
      hasData: rows.length > 0,
    });
    return {
      type: WidgetType.SkuPriceHistory,
      empty_reason: emptyReason,
      sku,
      weeks: period.weeks.map(toWeekRefDto),
      series: priceSeries(rows, period.weeks).map((series) => ({
        chain: chainRef(series.chain),
        prices: series.prices,
        promo: series.promo,
        first_price: series.firstPrice,
        last_price: series.lastPrice,
        change_percent: series.changePercent,
      })),
    };
  }
}
