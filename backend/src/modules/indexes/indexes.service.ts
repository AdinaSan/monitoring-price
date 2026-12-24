import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../access/region-scope';
import { SliceDimension } from '../pi/domain/metric-slices';
import { WaveWeeksService } from '../wave-weeks/wave-weeks.service';
import { comparisonFormulas, indexFormulas } from './domain/index-metrics';
import { comparisonItems, indexItems } from './domain/index-items';
import { type IndexWave, WaveSource } from './domain/index-wave';
import { shownWave } from './domain/week-candidates';
import {
  type CategoryReportDto,
  type CategoryReportQuery,
  ReportGroup,
} from './dto/category-report.dto';
import { toWaveDto } from './dto/index-common.dto';
import {
  type BasketIndexesDto,
  type BasketIndexesQuery,
  type IndexQuery,
  type IndexReportDto,
  IndexSlice,
} from './dto/index-report.dto';
import { appliedOf, formulaOf, optionsOf, valuesOf } from './index-response';
import { IndexRowsService, type RowsOptions } from './index-rows.service';
import { IndexWavesRepository } from './index-waves.repository';
import { IndexWeeksService } from './index-weeks.service';

const SLICE_DIMENSIONS: Readonly<
  Record<IndexSlice, readonly SliceDimension[]>
> = {
  [IndexSlice.Chain]: [SliceDimension.Chain],
  [IndexSlice.ChainRegion]: [SliceDimension.Chain, SliceDimension.Region],
  [IndexSlice.ChainCategory]: [SliceDimension.Chain, SliceDimension.Category],
  [IndexSlice.ChainKm]: [SliceDimension.Chain, SliceDimension.Km],
};

const GROUP_DIMENSIONS: Readonly<
  Record<ReportGroup, readonly SliceDimension[]>
> = {
  [ReportGroup.Category]: [SliceDimension.Chain, SliceDimension.Category],
  [ReportGroup.Km]: [SliceDimension.Chain, SliceDimension.Km],
};

/**
 * Индексы (BE-11.01, BE-11.05): PI волны по конкурентам, регионам, категориям и КМ; PI по корзинам
 * недели; отчёт «группа × конкурент» с «дешевле / дороже / равно». Формулы — из справочника метрик.
 */
@Injectable()
export class IndexesService {
  constructor(
    private readonly source: IndexRowsService,
    private readonly waves: IndexWavesRepository,
    private readonly weeks: WaveWeeksService,
    private readonly weekRows: IndexWeeksService,
  ) {}

  async report(query: IndexQuery, scope: RegionScope): Promise<IndexReportDto> {
    const options = optionsOf(query);
    const wave = await this.source.wave(query.wave_id, options, scope);
    const metrics = await this.source.activeMetrics();
    const { rows, pendingCheck } = await this.source.rows(
      [wave],
      options,
      scope,
      metrics,
    );
    return {
      wave: toWaveDto(wave),
      slice: query.slice,
      ...appliedOf(options),
      ...formulaOf(metrics),
      pending_check: pendingCheck,
      items: indexItems(
        rows,
        SLICE_DIMENSIONS[query.slice],
        indexFormulas(metrics),
      ).map((item) => ({
        chain_id: item.chainId,
        region_id: item.regionId,
        category_id: item.categoryId,
        km_number: item.kmNumber,
        ...valuesOf(item),
      })),
    };
  }

  /** PI сетей по всем корзинам одной недели (макет «PI по конкурентам и корзинам»). */
  async byBasket(
    query: BasketIndexesQuery,
    scope: RegionScope,
  ): Promise<BasketIndexesDto> {
    const options = optionsOf(query);
    const week = await this.weeks.resolve(
      {
        isoYear: query.iso_year,
        number: query.number,
        regionId: options.regionId,
      },
      scope,
    );
    const metrics = await this.source.activeMetrics();
    const head = { ...appliedOf(options), ...formulaOf(metrics) };
    if (week === null) {
      return {
        iso_year: null,
        number: null,
        ...head,
        waves: [],
        shown_wave_ids: [],
        items: [],
        awaiting_approval: [],
      };
    }
    const collected = await Promise.all(
      week.waves.map((wave) => this.waves.find(wave.id)),
    );
    const imported = await this.waves.importedOfWeek(week, {
      scope,
      regionId: options.regionId,
    });
    const waves = [
      ...collected.flatMap((wave) => (wave === undefined ? [] : [wave])),
      ...imported,
    ];
    const items: BasketIndexesDto['items'] = [];
    const awaiting: BasketIndexesDto['awaiting_approval'] = [];
    const shownIds: string[] = [];
    for (const [basketId, members] of groupByBasket(waves)) {
      const { rows, waves: used } = await this.weekRows.rows(
        members,
        options,
        scope,
        metrics,
      );
      shownIds.push(...used.map((wave) => wave.id));
      const shown = shownWave(used);
      for (const item of indexItems(
        rows,
        [SliceDimension.Chain],
        indexFormulas(metrics),
      )) {
        items.push({
          basket_id: basketId,
          chain_id: item.chainId,
          wave_id: shown?.id ?? null,
          starts_at: shown?.startsAt.toISOString() ?? null,
          ends_at: shown?.endsAt?.toISOString() ?? null,
          ...valuesOf(item),
        });
      }
      awaiting.push(...(await this.awaitingOf(basketId, used, options, scope)));
    }
    // Сеть с ценами из Excel уже есть в `items`: ждать утверждения ей не нужно.
    const calculated = new Set(items.map(pairKey));
    return {
      iso_year: week.isoYear,
      number: week.number,
      ...head,
      waves: waves.map(toWaveDto),
      shown_wave_ids: shownIds,
      items,
      awaiting_approval: awaiting.filter(
        (pair) => !calculated.has(pairKey(pair)),
      ),
    };
  }

  /** Сети показанных сборов корзины без утверждённых маркетов; в черновике таких нет. */
  private async awaitingOf(
    basketId: string,
    shown: readonly IndexWave[],
    options: RowsOptions,
    scope: RegionScope,
  ): Promise<BasketIndexesDto['awaiting_approval']> {
    const wave = shown.find((item) => item.source === WaveSource.Collected);
    if (!options.official || wave === undefined) return [];
    const chains = await this.waves.awaitingApproval(wave.id, {
      scope,
      regionId: options.regionId,
    });
    return chains.map(({ chainId, markets }) => ({
      basket_id: basketId,
      chain_id: chainId,
      markets,
    }));
  }

  /** Отчёт по категориям или КМ × конкурент (BE-11.05). */
  async categoryReport(
    query: CategoryReportQuery,
    scope: RegionScope,
  ): Promise<CategoryReportDto> {
    const options = optionsOf(query);
    const wave = await this.source.wave(query.wave_id, options, scope);
    const metrics = await this.source.activeMetrics();
    const { rows } = await this.source.rows([wave], options, scope, metrics);
    const items = comparisonItems(
      rows,
      GROUP_DIMENSIONS[query.by],
      comparisonFormulas(metrics),
    );
    return {
      wave: toWaveDto(wave),
      by: query.by,
      ...appliedOf(options),
      ...formulaOf(metrics),
      items: items.map((item) => ({
        category_id: item.categoryId,
        km_number: item.kmNumber,
        chain_id: item.chainId,
        ...valuesOf(item),
        cheaper: item.cheaper,
        pricier: item.pricier,
        equal: item.equal,
      })),
    };
  }
}

function pairKey(pair: { basket_id: string; chain_id: string | null }): string {
  return `${pair.basket_id}:${pair.chain_id ?? ''}`;
}

function groupByBasket(waves: readonly IndexWave[]): Map<string, IndexWave[]> {
  const groups = new Map<string, IndexWave[]>();
  for (const wave of waves) {
    const members = groups.get(wave.basketId);
    if (members) members.push(wave);
    else groups.set(wave.basketId, [wave]);
  }
  return groups;
}
