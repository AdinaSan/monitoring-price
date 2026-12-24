import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock';
import type { RegionScope } from '../access/region-scope';
import { PreviousPricesRepository } from '../app-rows/queries/previous-prices.repository';
import { deviationPercent } from '../review/domain/deviation';
import {
  toWaveWeekDto,
  waveIdsOf,
  WaveWeeksService,
} from '../wave-weeks/wave-weeks.service';
import { DashboardAttentionRepository } from './dashboard-attention.repository';
import { DashboardNowRepository } from './dashboard-now.repository';
import { storeRef } from './dto/dashboard-common.dto';
import {
  attentionRank,
  countByKind,
  marketAttention,
} from './domain/market-attention';
import type {
  DashboardAttention,
  DashboardAttentionQuery,
} from './dto/dashboard-attention.dto';

const person = (id: string | null, fullName: string | null) =>
  id === null || fullName === null ? null : { id, full_name: fullName };

/** «Требуют внимания» на дашборде (BE-5.09): строки «Внимание» и проблемные маркеты. */
@Injectable()
export class DashboardAttentionService {
  constructor(
    private readonly weeks: WaveWeeksService,
    private readonly repository: DashboardAttentionRepository,
    private readonly current: DashboardNowRepository,
    private readonly previous: PreviousPricesRepository,
    private readonly clock: Clock,
  ) {}

  async attention(
    query: DashboardAttentionQuery,
    scope: RegionScope,
  ): Promise<DashboardAttention> {
    const { selection, waveIds } = await this.select(query, scope);
    const visibility = { scope, regionId: query.region_id };
    const now = this.clock.now();
    const [rows, candidates] = await Promise.all([
      this.repository.rows(waveIds, visibility, query.limit),
      this.repository.markets(waveIds, visibility, now),
    ]);
    const previous = await this.previous.forRows(
      rows.items.map((row) => row.id),
    );
    const markets = candidates
      .map((market) => ({ ...market, kinds: marketAttention(market, now) }))
      .filter((market) => market.kinds.length > 0);
    const ranked = markets
      .map((market, index) => ({ market, index }))
      .sort(
        (a, b) =>
          attentionRank(a.market.kinds) - attentionRank(b.market.kinds) ||
          a.index - b.index,
      )
      .map(({ market }) => market);
    return {
      wave: selection === null ? null : toWaveWeekDto(selection),
      rows: {
        total: rows.total,
        items: rows.items.map((row) => {
          const past = previous.get(row.id)?.shelfPrice ?? null;
          return {
            id: row.id,
            version: row.version,
            task_id: row.taskId,
            wave_id: row.waveId,
            region_id: row.regionId,
            status: row.status,
            warnings: [...row.warnings],
            sku: row.sku,
            store: storeRef(row.store),
            operator: person(row.operatorId, row.operatorName),
            shelf_price: row.shelfPrice,
            previous_price: past,
            deviation_percent: deviationPercent(row.shelfPrice, past),
            entered_at: row.enteredAt?.toISOString() ?? null,
          };
        }),
      },
      markets: {
        total: markets.length,
        by_kind: countByKind(markets),
        items: ranked.slice(0, query.limit).map((market) => ({
          task_id: market.taskId,
          version: market.version,
          status: market.status,
          kinds: market.kinds,
          store: storeRef(market.store),
          basket: market.basket,
          region_id: market.regionId,
          operator: person(market.operatorId, market.operatorName),
          wave_id: market.waveId,
          wave_starts_at: market.waveStartsAt.toISOString(),
          wave_ends_at: market.waveEndsAt.toISOString(),
        })),
      },
    };
  }

  /** Сборы выбранной недели или, с `current`, все сборы, где сейчас есть работа. */
  private async select(query: DashboardAttentionQuery, scope: RegionScope) {
    if (query.current === true) {
      if (query.region_id !== undefined) scope.assertRegion(query.region_id);
      const waves = await this.current.waves({
        scope,
        regionId: query.region_id,
      });
      return { selection: null, waveIds: waves.map((wave) => wave.id) };
    }
    const selection = await this.weeks.resolve(
      {
        waveId: query.wave_id,
        isoYear: query.iso_year,
        number: query.number,
        regionId: query.region_id,
      },
      scope,
    );
    return { selection, waveIds: waveIdsOf(selection) };
  }
}
