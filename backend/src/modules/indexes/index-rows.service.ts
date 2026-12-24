import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RegionScope } from '../access/region-scope';
import { historyPiRow } from '../history-import/domain/history-pi-rows';
import { HistoryWavesRepository } from '../history-import/history-waves.repository';
import { MetricsService } from '../metrics/metrics.service';
import { FormulaField } from '../metrics/formula';
import { withMarketMedian } from '../pi/domain/metric-slices';
import type { PiRow } from '../pi/domain/pi-rows';
import { PiService } from '../pi/pi.service';
import { exactMatchesOnly } from './domain/exact-match';
import {
  type ActiveMetrics,
  IndexMetric,
  metricOf,
} from './domain/index-metrics';
import { type IndexWave, WaveSource } from './domain/index-wave';
import { IndexWavesRepository } from './index-waves.repository';

/** Какие строки брать: официальные или черновик, без аналогов, один регион. */
export interface RowsOptions {
  official: boolean;
  exactOnly: boolean;
  regionId: string | undefined;
}

/** Строки «SKU × конкурент» одной или нескольких волн. */
export interface IndexRows {
  rows: PiRow[];
  /** Строк с ценой в 2+ раза от нашей, ждущих проверки офиса (в PI не вошли). */
  pendingCheck: number;
  /**
   * Есть ли в собранных волнах цена, вошедшая в PI (в запрошенном режиме, регионе и зоне
   * видимости). Фильтр «только точные» не влияет: он не должен менять выбранный сбор.
   */
  hasCollectedPrices: boolean;
}

/**
 * Строки для индексов (BE-11.01): собранная волна — тем же путём, что `/admin/pi` (официальный —
 * только утверждённые маркеты, черновик — все); загруженная из Excel — цены файла. Только
 * видимые регионы; фильтр «только точные совпадения»; медиана рынка пересчитывается после фильтра.
 */
@Injectable()
export class IndexRowsService {
  constructor(
    private readonly pi: PiService,
    private readonly metrics: MetricsService,
    private readonly waves: IndexWavesRepository,
    private readonly history: HistoryWavesRepository,
  ) {}

  activeMetrics(): Promise<ActiveMetrics> {
    return this.metrics.active();
  }

  /** Волна по id: 404 — нет такой; 403 — загруженная волна чужого региона или чужой регион фильтра. */
  async wave(
    waveId: string,
    options: RowsOptions,
    scope: RegionScope,
  ): Promise<IndexWave> {
    if (options.regionId !== undefined) scope.assertRegion(options.regionId);
    const wave = await this.waves.find(waveId);
    if (wave === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    if (wave.regionId !== null) scope.assertRegion(wave.regionId);
    return wave;
  }

  async rows(
    waves: readonly IndexWave[],
    options: RowsOptions,
    scope: RegionScope,
    metrics: ActiveMetrics,
  ): Promise<IndexRows> {
    const collected = await Promise.all(
      waves
        .filter((wave) => wave.source === WaveSource.Collected)
        .map((wave) =>
          this.pi.rows(wave.id, options.official, scope, new Map(metrics)),
        ),
    );
    const imported = await this.history.sourceRows(
      waves
        .filter((wave) => wave.source === WaveSource.Imported)
        .map((wave) => wave.id),
    );
    const inRegion = (row: PiRow) =>
      options.regionId === undefined || row.regionId === options.regionId;
    const collectedRows = collected.flat().filter(inRegion);
    const all = [
      ...collectedRows,
      ...imported
        .filter((row) => scope.includes(row.regionId))
        .map(historyPiRow)
        .filter(inRegion),
    ];
    const filtered = options.exactOnly ? exactMatchesOnly(all) : all;
    return {
      rows: withMarketMedian(
        filtered,
        metricOf(metrics, IndexMetric.MarketMedian).formula,
      ),
      pendingCheck: all.filter((row) => row.pendingCheck).length,
      hasCollectedPrices: collectedRows.some(
        (row) => row.values[FormulaField.Found] === true,
      ),
    };
  }
}
