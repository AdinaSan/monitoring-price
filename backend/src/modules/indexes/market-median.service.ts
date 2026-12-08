import { Injectable } from '@nestjs/common';
import {
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import type { RegionScope } from '../access/region-scope';
import { IndexMetric, medianFormulas, metricOf } from './domain/index-metrics';
import {
  medianIndexes,
  type SkuMarket,
  skuMarkets,
} from './domain/market-median';
import { toWaveDto } from './dto/index-common.dto';
import type {
  MarketMedianDto,
  MarketMedianQuery,
} from './dto/market-median.dto';
import { appliedOf, optionsOf } from './index-response';
import { IndexRowsService } from './index-rows.service';
import {
  IndexSkusRepository,
  type SkuRef,
  skuRefOf,
} from './index-skus.repository';

/**
 * Медиана рынка по SKU (BE-11.02): медиана, минимум и максимум цен конкурентов и PI к медиане —
 * по метрикам справочника, тем же движком, что колонки медианы в выгрузке (одна правда).
 */
@Injectable()
export class MarketMedianService {
  constructor(
    private readonly source: IndexRowsService,
    private readonly skus: IndexSkusRepository,
  ) {}

  async list(
    query: MarketMedianQuery,
    scope: RegionScope,
  ): Promise<MarketMedianDto> {
    const options = optionsOf(query);
    const wave = await this.source.wave(query.wave_id, options, scope);
    const metrics = await this.source.activeMetrics();
    const { rows } = await this.source.rows([wave], options, scope, metrics);
    const formulas = medianFormulas(metrics);
    const all = skuMarkets(rows, formulas);
    const refs = await this.skus.byIds(all.map((market) => market.skuId));
    const filtered = all
      .filter((market) => matches(market, query, refs))
      .sort(
        (a, b) =>
          skuRefOf(refs, a.skuId).code.localeCompare(
            skuRefOf(refs, b.skuId).code,
          ) || a.regionId.localeCompare(b.regionId),
      );
    const listed = query.only_with_median
      ? filtered.filter((market) => market.median !== null)
      : filtered;
    const offset = toPaginationOffset(query);
    const metric = (code: IndexMetric) => {
      const { formula, version } = metricOf(metrics, code).metric;
      return { formula, version };
    };
    return {
      wave: toWaveDto(wave),
      ...appliedOf(options),
      metrics: {
        market_median: metric(IndexMetric.MarketMedian),
        pi_median: metric(IndexMetric.PiMedian),
      },
      pi_to_median: medianIndexes(filtered, formulas.piMedian).map((index) => ({
        region_id: index.regionId,
        value: index.value,
        skus_with_median: index.withMedian,
        skus_total: index.total,
      })),
      items: listed.slice(offset, offset + query.page_size).map((market) => ({
        sku: skuRefOf(refs, market.skuId),
        region_id: market.regionId,
        category_id: market.categoryId,
        km_number: market.kmNumber,
        our_price: market.ourPrice,
        median: market.median,
        min_price: market.minPrice,
        max_price: market.maxPrice,
        deviation_from_median:
          market.ourPrice === null ||
          market.median === null ||
          market.median <= 0
            ? null
            : market.ourPrice / market.median - 1,
        competitors_found: market.found,
        competitors_total: market.total,
      })),
      meta: toPaginationMeta(query, listed.length),
    };
  }
}

function matches(
  market: SkuMarket,
  query: MarketMedianQuery,
  refs: ReadonlyMap<string, SkuRef>,
): boolean {
  if (
    query.category_id !== undefined &&
    market.categoryId !== query.category_id
  ) {
    return false;
  }
  if (query.km_number !== undefined && market.kmNumber !== query.km_number) {
    return false;
  }
  if (query.search === undefined) return true;
  const needle = query.search.toLowerCase();
  const sku = skuRefOf(refs, market.skuId);
  return (
    sku.code.toLowerCase().includes(needle) ||
    sku.name.toLowerCase().includes(needle)
  );
}
