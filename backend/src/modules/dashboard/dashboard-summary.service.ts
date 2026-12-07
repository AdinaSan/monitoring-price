import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import type { RegionScope } from '../access/region-scope';
import { RegionsService } from '../regions/regions.service';
import type { WaveWeekQuery } from '../wave-weeks/dto/wave-week.dto';
import {
  toWaveWeekDto,
  type WaveWeekSelection,
  waveIdsOf,
  WaveWeeksService,
} from '../wave-weeks/wave-weeks.service';
import { toStatusCounts } from '../waves/queries/waves.mapper';
import { DashboardProgressRepository } from './dashboard-progress.repository';
import { collectionDays } from './domain/collection-days';
import { progressPercent, rowProgress, statusMap } from './domain/progress';
import type {
  DashboardSummary,
  RegionProgress,
} from './dto/dashboard-summary.dto';
import {
  type PriceCoverage,
  PriceCoverageService,
} from './price-coverage.service';

type Counts = Awaited<ReturnType<DashboardSummaryService['counts']>>;

/** Сводка дашборда (BE-5.09): ход волны по регионам, покрытие, сбор по дням. */
@Injectable()
export class DashboardSummaryService {
  constructor(
    private readonly weeks: WaveWeeksService,
    private readonly progress: DashboardProgressRepository,
    private readonly coverage: PriceCoverageService,
    private readonly regions: RegionsService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async summary(
    query: WaveWeekQuery,
    scope: RegionScope,
  ): Promise<DashboardSummary> {
    const selection = await this.weeks.resolve(
      {
        waveId: query.wave_id,
        isoYear: query.iso_year,
        number: query.number,
        regionId: query.region_id,
      },
      scope,
    );
    const [counts, coverage] = await Promise.all([
      this.counts(selection, scope, query.region_id),
      this.coverage.forWaves(waveIdsOf(selection), {
        scope,
        regionId: query.region_id,
      }),
    ]);
    const rows = rowProgress(counts.rows);
    return {
      wave: selection === null ? null : toWaveWeekDto(selection),
      region_id: query.region_id ?? null,
      tasks: toStatusCounts(statusMap(counts.statuses)),
      stores: counts.stores.total,
      rows,
      progress_percent: progressPercent(rows),
      price_coverage: coverage.overall,
      regions: await this.regionProgress(counts, coverage),
      collection: this.collection(selection, counts),
    };
  }

  private async counts(
    selection: WaveWeekSelection | null,
    scope: RegionScope,
    regionId: string | undefined,
  ) {
    const waveIds = waveIdsOf(selection);
    const visibility = selection?.visibility ?? { scope, regionId };
    const [statuses, rows, stores, days] = await Promise.all([
      this.progress.taskStatuses(waveIds, visibility),
      this.progress.rowStatuses(waveIds, visibility),
      this.progress.stores(waveIds, visibility),
      this.progress.enteredByDay(
        waveIds,
        visibility,
        this.config.get('APP_TZ'),
      ),
    ]);
    return { statuses, rows, stores, days };
  }

  private async regionProgress(
    counts: Counts,
    coverage: PriceCoverage,
  ): Promise<RegionProgress[]> {
    const ids = [...new Set(counts.statuses.map((count) => count.regionId))];
    const regions = await this.regions.findExisting(ids);
    return regions.map((region) => {
      const rows = rowProgress(
        counts.rows.filter((count) => count.regionId === region.id),
      );
      return {
        region,
        tasks: toStatusCounts(
          statusMap(
            counts.statuses.filter((count) => count.regionId === region.id),
          ),
        ),
        stores:
          counts.stores.byRegion.find((count) => count.regionId === region.id)
            ?.stores ?? 0,
        rows,
        progress_percent: progressPercent(rows),
        price_coverage: coverage.byRegion.get(region.id) ?? null,
      };
    });
  }

  private collection(
    selection: WaveWeekSelection | null,
    counts: Counts,
  ): DashboardSummary['collection'] {
    const result = collectionDays({
      windows: selection?.waves ?? [],
      counts: counts.days,
      now: this.clock.now(),
      timeZone: this.config.get('APP_TZ'),
    });
    return {
      checked_total: result.checkedTotal,
      checked_today: result.checkedToday,
      days: result.days,
    };
  }
}
