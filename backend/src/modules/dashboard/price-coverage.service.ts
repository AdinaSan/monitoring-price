import { Injectable } from '@nestjs/common';
import { evaluateFormula } from '../metrics/formula';
import { type ActiveMetric, MetricsService } from '../metrics/metrics.service';
import type { PiRow } from '../pi/domain/pi-rows';
import { PiService } from '../pi/pi.service';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import type { MetricValue } from './dto/dashboard-common.dto';
import { toMetricValue } from './domain/metric-value';

/** Код стандартной метрики покрытия в справочнике (BE-5.17). */
export const COVERAGE_METRIC = 'coverage';

export interface PriceCoverage {
  /** Значение по всем видимым строкам; `null` — метрики нет в справочнике. */
  overall: MetricValue | null;
  byRegion: ReadonlyMap<string, number | null>;
}

/**
 * Покрытие цен на дашборде (BE-5.09, BE-5.18): формула `coverage` берётся из справочника метрик,
 * строки — те же «SKU × конкурент», что у PI, по черновым данным (все внесённые цены, Q-41).
 */
@Injectable()
export class PriceCoverageService {
  constructor(
    private readonly metrics: MetricsService,
    private readonly pi: PiService,
  ) {}

  async forWaves(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<PriceCoverage> {
    const active = await this.metrics.active();
    const metric = active.get(COVERAGE_METRIC);
    if (metric === undefined) return { overall: null, byRegion: new Map() };
    const rows: PiRow[] = [];
    for (const waveId of waveIds) {
      const waveRows = await this.pi.rows(
        waveId,
        false,
        visibility.scope,
        active,
      );
      rows.push(
        ...waveRows.filter(
          (row) =>
            visibility.regionId === undefined ||
            row.regionId === visibility.regionId,
        ),
      );
    }
    return {
      overall: toMetricValue(metric, evaluate(metric, rows)),
      byRegion: byRegion(metric, rows),
    };
  }
}

function evaluate(metric: ActiveMetric, rows: readonly PiRow[]): number | null {
  return rows.length === 0
    ? null
    : evaluateFormula(
        metric.formula,
        rows.map((row) => row.values),
      );
}

function byRegion(
  metric: ActiveMetric,
  rows: readonly PiRow[],
): Map<string, number | null> {
  const groups = new Map<string, PiRow[]>();
  for (const row of rows) {
    const members = groups.get(row.regionId) ?? [];
    members.push(row);
    groups.set(row.regionId, members);
  }
  return new Map(
    [...groups].map(([regionId, members]) => [
      regionId,
      evaluate(metric, members),
    ]),
  );
}
