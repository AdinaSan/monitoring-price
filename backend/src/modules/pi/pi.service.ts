import { Injectable } from '@nestjs/common';
import { MetricLevel } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { Clock } from '../../common/time/clock';
import type { RegionScope } from '../access/region-scope';
import { compileOrThrow } from '../metrics/formula-check';
import { type ActiveMetric, MetricsService } from '../metrics/metrics.service';
import {
  LEVEL_SLICES,
  type MetricSlice,
  metricSlices,
  withMarketMedian,
} from './domain/metric-slices';
import { type PiItem, PiSlice, piItems } from './domain/pi-calculation';
import { buildPiRows, type PiRow } from './domain/pi-rows';
import { isOfficial, PiSourceRepository } from './pi-source.repository';
import { PiSnapshotsRepository } from './pi-snapshots.repository';

/** Коды стандартных метрик, без которых PI не считается (BE-5.17). */
export const PI_METRIC = 'pi';
export const MARKET_MEDIAN_METRIC = 'market_median';

export interface PiReport {
  metric: ActiveMetric;
  items: PiItem[];
  /** Строк с ценой в 2+ раза от нашей, ждущих проверки офиса (в PI не вошли). */
  pendingCheck: number;
}

/**
 * Прайс-индекс волны (BE-5.07) на формулах справочника (BE-5.18, Q-48): официальный — только
 * утверждённые маркеты, черновик — все внесённые цены. Видимость — по регионам пользователя.
 */
@Injectable()
export class PiService {
  constructor(
    private readonly sources: PiSourceRepository,
    private readonly snapshots: PiSnapshotsRepository,
    private readonly metrics: MetricsService,
    private readonly clock: Clock,
  ) {}

  async report(
    waveId: string,
    official: boolean,
    scope: RegionScope,
  ): Promise<PiReport> {
    const metrics = await this.metrics.active();
    const rows = await this.rows(waveId, official, scope, metrics);
    const metric = required(metrics, PI_METRIC);
    return {
      metric,
      items: piItems(rows, metric.formula),
      pendingCheck: rows.filter((row) => row.pendingCheck).length,
    };
  }

  /** Предпросмотр формулы (в том числе несохранённой) на данных волны. */
  async preview(
    request: {
      waveId: string;
      formula: string;
      level: MetricLevel;
      official: boolean;
    },
    scope: RegionScope,
  ): Promise<MetricSlice[]> {
    const formula = compileOrThrow(request.formula);
    const metrics = await this.metrics.active();
    const rows = await this.rows(
      request.waveId,
      request.official,
      scope,
      metrics,
    );
    return metricSlices(formula, rows, LEVEL_SLICES[request.level]);
  }

  /**
   * Пересчёт официального снимка волны (кнопка «Пересчитать», Q-48; позже — при утверждении).
   * В снимок идут разрезы «сеть в регионе» и «сеть во всех регионах», по всем регионам.
   */
  async recalculate(waveId: string, scope: RegionScope): Promise<number> {
    const basketId = await this.snapshots.basketOf(waveId);
    if (basketId === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    const { items, metric } = await this.report(waveId, true, scope);
    const stored = items.filter(
      (item) =>
        item.slice === PiSlice.ChainRegion || item.slice === PiSlice.Chain,
    );
    return this.snapshots.transaction((tx) =>
      this.snapshots.replace(
        tx,
        { waveId, basketId, at: this.clock.now() },
        stored,
        { formula: metric.metric.formula, version: metric.metric.version },
      ),
    );
  }

  /** Строки «SKU × конкурент» волны для формул метрик (дашборд, предпросмотр, PI). */
  async rows(
    waveId: string,
    official: boolean,
    scope: RegionScope,
    metrics: Map<string, ActiveMetric>,
  ): Promise<PiRow[]> {
    if ((await this.snapshots.basketOf(waveId)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const sources = await this.sources.forWave(waveId);
    const visible = sources.filter(
      (row) => scope.includes(row.regionId) && (!official || isOfficial(row)),
    );
    const median = required(metrics, MARKET_MEDIAN_METRIC);
    return withMarketMedian(buildPiRows(visible), median.formula);
  }
}

function required(
  metrics: Map<string, ActiveMetric>,
  code: string,
): ActiveMetric {
  const metric = metrics.get(code);
  if (metric === undefined)
    throw new Error(`Standard metric ${code} is missing`);
  return metric;
}
