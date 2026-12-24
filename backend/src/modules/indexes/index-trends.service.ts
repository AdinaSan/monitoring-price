import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RegionScope } from '../access/region-scope';
import { HistoryWavesRepository } from '../history-import/history-waves.repository';
import { SliceDimension } from '../pi/domain/metric-slices';
import { contributions } from './domain/contribution';
import { indexFormulas } from './domain/index-metrics';
import { indexItems } from './domain/index-items';
import type { IndexWave } from './domain/index-wave';
import { shownWave } from './domain/week-candidates';
import { toWaveDto } from './dto/index-common.dto';
import type {
  ContributionQuery,
  ContributionsDto,
  TrendDto,
  TrendQuery,
} from './dto/index-trend.dto';
import { IndexSkusRepository, skuRefOf } from './index-skus.repository';
import { appliedOf, formulaOf, optionsOf, valuesOf } from './index-response';
import { IndexRowsService } from './index-rows.service';
import { IndexWavesRepository } from './index-waves.repository';
import { IndexWeeksService } from './index-weeks.service';

/**
 * Тренды PI по волнам и SKU с наибольшим вкладом (BE-11.04). Точка тренда — неделя корзины:
 * собранная волна (из нескольких за неделю — одна, `IndexWeeksService`) или прошлые волны из Excel (по регионам), чтобы история не начиналась с нуля.
 */
@Injectable()
export class IndexTrendsService {
  constructor(
    private readonly source: IndexRowsService,
    private readonly waves: IndexWavesRepository,
    private readonly history: HistoryWavesRepository,
    private readonly skus: IndexSkusRepository,
    private readonly weekRows: IndexWeeksService,
  ) {}

  async trend(query: TrendQuery, scope: RegionScope): Promise<TrendDto> {
    const options = optionsOf(query);
    if (options.regionId !== undefined) scope.assertRegion(options.regionId);
    if (!(await this.history.basketExists(query.basket_id))) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const filter = { scope, regionId: options.regionId };
    const weeks = lastWeeks(
      [
        ...(await this.waves.collectedOfBasket(
          query.basket_id,
          filter,
          query.limit,
        )),
        ...(await this.waves.importedOfBasket(query.basket_id, filter)),
      ],
      query.limit,
    );
    const metrics = await this.source.activeMetrics();
    const items: TrendDto['items'] = [];
    const points: TrendDto['points'] = [];
    for (const members of weeks) {
      const { rows, waves } = await this.weekRows.rows(
        members,
        options,
        scope,
        metrics,
      );
      const point = pointOf(waves);
      points.push(point);
      const chainRows =
        query.chain_id === undefined
          ? rows
          : rows.filter((row) => row.chainId === query.chain_id);
      for (const item of indexItems(
        chainRows,
        [SliceDimension.Chain],
        indexFormulas(metrics),
      )) {
        items.push({
          iso_year: point.iso_year,
          number: point.number,
          chain_id: item.chainId,
          ...valuesOf(item),
        });
      }
    }
    return {
      basket_id: query.basket_id,
      chain_id: query.chain_id ?? null,
      ...appliedOf(options),
      ...formulaOf(metrics),
      points,
      items,
    };
  }

  async contributions(
    query: ContributionQuery,
    scope: RegionScope,
  ): Promise<ContributionsDto> {
    const options = optionsOf(query);
    const wave = await this.source.wave(query.wave_id, options, scope);
    const metrics = await this.source.activeMetrics();
    const { rows } = await this.source.rows([wave], options, scope, metrics);
    const chainRows =
      query.chain_id === undefined
        ? rows
        : rows.filter((row) => row.chainId === query.chain_id);
    const top = contributions(chainRows).slice(0, query.limit);
    const refs = await this.skus.byIds(top.map((item) => item.skuId));
    return {
      wave: toWaveDto(wave),
      chain_id: query.chain_id ?? null,
      ...appliedOf(options),
      ...formulaOf(metrics),
      chains: indexItems(
        chainRows,
        [SliceDimension.Chain],
        indexFormulas(metrics),
      ).map((item) => ({ chain_id: item.chainId, ...valuesOf(item) })),
      items: top.map((item) => ({
        sku: skuRefOf(refs, item.skuId),
        chain_id: item.chainId,
        region_id: item.regionId,
        our_price: item.ourPrice,
        competitor_price: item.competitorPrice,
        sales_volume: item.salesQty,
        weight: item.weight,
        deviation: item.deviation,
        contribution: item.contribution,
      })),
    };
  }
}

/** Волны по неделям; последние `limit` недель по возрастанию даты. */
function lastWeeks(waves: readonly IndexWave[], limit: number): IndexWave[][] {
  const weeks = new Map<string, IndexWave[]>();
  for (const wave of waves) {
    const key = `${String(wave.isoYear)}-${String(wave.number)}`;
    const members = weeks.get(key);
    if (members) members.push(wave);
    else weeks.set(key, [wave]);
  }
  const start = (members: readonly IndexWave[]) =>
    Math.min(...members.map((wave) => wave.startsAt.getTime()));
  return [...weeks.values()]
    .sort((a, b) => start(b) - start(a))
    .slice(0, limit)
    .reverse();
}

function pointOf(members: readonly IndexWave[]): TrendDto['points'][number] {
  const first =
    shownWave(members) ??
    members.reduce((earliest, wave) =>
      wave.startsAt < earliest.startsAt ? wave : earliest,
    );
  return {
    iso_year: first.isoYear,
    number: first.number,
    starts_at: first.startsAt.toISOString(),
    source: first.source,
    wave_ids: members.map((wave) => wave.id),
  };
}
