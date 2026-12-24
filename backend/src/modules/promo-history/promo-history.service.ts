import { Injectable } from '@nestjs/common';
import {
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import type { RegionScope } from '../access/region-scope';
import type { WeekRef } from '../analytics/domain/period-weeks';
import type { SkuRef } from '../analytics/dto/analytics-refs.dto';
import { toWeekRefDto } from '../analytics/dto/period.dto';
import {
  periodWaveIds,
  WavePeriodsService,
} from '../analytics/wave-periods.service';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import { formatLocalDate } from '../waves/schedule/local-date';
import { localDateOf } from '../waves/schedule/time-zone';
import { buildPromoEpisodes, type PromoEpisode } from './domain/promo-episodes';
import { type PromoFrequency, promoFrequency } from './domain/promo-frequency';
import type { PromoObservation } from './domain/promo-observation';
import { toPromoEpisodeDto } from './dto/promo-episode.dto';
import type { PromoHistory } from './dto/promo-history.dto';
import type { PromoHistoryQuery } from './dto/promo-history-query.dto';
import { toPromoSummaryDto } from './dto/promo-summary.dto';
import { PromoHistoryRepository } from './promo-history.repository';

/** Что выбрано: SKU, регион, сеть, последние N недель. */
export interface PromoHistoryFilter {
  skuId: string;
  regionId: string | undefined;
  chainId: string | undefined;
  weeks: number;
}

/** Разобранная история промо SKU: наблюдения, эпизоды и частота. */
export interface PromoAnalysis {
  sku: SkuRef;
  weeks: WeekRef[];
  /** Сборы периода и видимость — чтобы объяснить, почему наблюдений нет. */
  waveIds: string[];
  visibility: WaveVisibility;
  observations: PromoObservation[];
  episodes: PromoEpisode[];
  frequency: PromoFrequency;
}

/**
 * История промо конкурентов по SKU (BE-7.03): эпизоды акций по маркетам и частота по сетям
 * за последние N недель, только регионы пользователя. Источник и для виджета «Промо конкурентов».
 */
@Injectable()
export class PromoHistoryService {
  constructor(
    private readonly repository: PromoHistoryRepository,
    private readonly periods: WavePeriodsService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async analyse(
    filter: PromoHistoryFilter,
    scope: RegionScope,
  ): Promise<PromoAnalysis> {
    const period = await this.periods.resolve(
      { weeks: filter.weeks, regionId: filter.regionId, basketId: undefined },
      scope,
    );
    const sku = await this.repository.sku(filter.skuId);
    if (sku === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    const waveIds = periodWaveIds(period);
    const observations = await this.repository.observations({
      skuId: filter.skuId,
      waveIds,
      visibility: period.visibility,
      chainId: filter.chainId,
    });
    const today = formatLocalDate(
      localDateOf(this.clock.now(), this.config.get('APP_TZ')),
    );
    const episodes = buildPromoEpisodes(observations, today);
    return {
      sku,
      weeks: period.weeks,
      waveIds,
      visibility: period.visibility,
      observations,
      episodes,
      frequency: promoFrequency(observations, episodes),
    };
  }

  async list(
    query: PromoHistoryQuery,
    scope: RegionScope,
  ): Promise<PromoHistory> {
    const analysis = await this.analyse(
      {
        skuId: query.sku_id,
        regionId: query.region_id,
        chainId: query.chain_id,
        weeks: query.weeks,
      },
      scope,
    );
    const episodes =
      query.promo_type_id === undefined
        ? analysis.episodes
        : analysis.episodes.filter(
            (episode) => episode.mechanic?.id === query.promo_type_id,
          );
    const offset = toPaginationOffset(query);
    return {
      sku: analysis.sku,
      period: { weeks: analysis.weeks.map(toWeekRefDto) },
      summary: toPromoSummaryDto(analysis.frequency),
      items: episodes
        .slice(offset, offset + query.page_size)
        .map(toPromoEpisodeDto),
      meta: toPaginationMeta(query, episodes.length),
    };
  }
}
