import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../access/region-scope';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import { periodStart, type WeekRef, weeksOf } from './domain/period-weeks';
import {
  type PeriodWave,
  WavePeriodsRepository,
} from './wave-periods.repository';

/** Что выбрал пользователь: последние N недель, регион, корзина. */
export interface WavePeriodRequest {
  weeks: number;
  regionId: string | undefined;
  basketId: string | undefined;
}

/** Волны периода и ось недель; `visibility` — для фильтра заданий по регионам. */
export interface WavePeriod {
  waves: PeriodWave[];
  weeks: WeekRef[];
  visibility: WaveVisibility;
}

/**
 * Период «последние N недель» (BE-7.03, BE-7.04): от старта самой поздней видимой волны
 * (с учётом региона и корзины) назад на N недель. Регион вне зоны видимости — 403.
 */
@Injectable()
export class WavePeriodsService {
  constructor(private readonly repository: WavePeriodsRepository) {}

  async resolve(
    request: WavePeriodRequest,
    scope: RegionScope,
  ): Promise<WavePeriod> {
    if (request.regionId !== undefined) scope.assertRegion(request.regionId);
    const visibility: WaveVisibility = { scope, regionId: request.regionId };
    const filter = { visibility, basketId: request.basketId };
    const latest = await this.repository.latest(filter);
    if (latest === undefined) return { waves: [], weeks: [], visibility };
    const waves = await this.repository.between(
      periodStart(latest.startsAt, request.weeks),
      latest.startsAt,
      filter,
    );
    return { waves, weeks: weeksOf(waves), visibility };
  }

  /** Id самой поздней видимой волны корзины (с учётом региона); нет — undefined. */
  async latestWaveId(
    request: { regionId: string | undefined; basketId: string },
    scope: RegionScope,
  ): Promise<string | undefined> {
    if (request.regionId !== undefined) scope.assertRegion(request.regionId);
    const latest = await this.repository.latest({
      visibility: { scope, regionId: request.regionId },
      basketId: request.basketId,
    });
    return latest?.id;
  }
}

export function periodWaveIds(period: WavePeriod): string[] {
  return period.waves.map((wave) => wave.id);
}
