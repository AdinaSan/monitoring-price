import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import {
  FOREIGN_REGION_REASON,
  type RegionScope,
} from '../access/region-scope';
import type { WaveWeekDto } from './dto/wave-week.dto';
import {
  type WaveVisibility,
  WaveWeeksRepository,
  type WeekWave,
} from './wave-weeks.repository';

/** Что выбрал пользователь: одну волну, неделю или ничего (последняя неделя). */
export interface WaveWeekRequest {
  waveId?: string;
  isoYear?: number;
  number?: number;
  regionId?: string;
}

/** Выбранная неделя и её видимые волны. */
export interface WaveWeekSelection {
  isoYear: number;
  number: number;
  waves: WeekWave[];
  visibility: WaveVisibility;
}

/**
 * Выбор волны для экранов офиса (Q-07): по умолчанию — неделя самой поздней видимой волны,
 * `iso_year` + `number` — волны всех корзин недели, `wave_id` — одна волна. Чужой регион
 * в фильтре и волна без заданий в своих регионах — 403, нет волны — 404.
 */
@Injectable()
export class WaveWeeksService {
  constructor(private readonly repository: WaveWeeksRepository) {}

  async resolve(
    request: WaveWeekRequest,
    scope: RegionScope,
  ): Promise<WaveWeekSelection | null> {
    if (request.regionId !== undefined) scope.assertRegion(request.regionId);
    const visibility: WaveVisibility = { scope, regionId: request.regionId };
    if (request.waveId !== undefined) {
      return this.single(request.waveId, visibility);
    }
    const week =
      request.isoYear !== undefined && request.number !== undefined
        ? { isoYear: request.isoYear, number: request.number }
        : await this.repository.latestWeek(visibility);
    if (week === undefined) return null;
    return {
      ...week,
      waves: await this.repository.ofWeek(week, visibility),
      visibility,
    };
  }

  private async single(
    waveId: string,
    visibility: WaveVisibility,
  ): Promise<WaveWeekSelection> {
    const wave = await this.repository.byId(waveId);
    if (wave === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    if (!(await this.repository.isVisible(waveId, visibility))) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: FOREIGN_REGION_REASON,
      });
    }
    return {
      isoYear: wave.isoYear,
      number: wave.number,
      waves: [wave],
      visibility,
    };
  }
}

export function waveIdsOf(selection: WaveWeekSelection | null): string[] {
  return selection === null ? [] : selection.waves.map((wave) => wave.id);
}

/** Неделя для ответа API. */
export function toWaveWeekDto(selection: WaveWeekSelection): WaveWeekDto {
  const starts = selection.waves.map((wave) => wave.startsAt.getTime());
  const ends = selection.waves.map((wave) => wave.endsAt.getTime());
  const iso = (values: number[], pick: (...v: number[]) => number) =>
    values.length === 0 ? null : new Date(pick(...values)).toISOString();
  return {
    iso_year: selection.isoYear,
    number: selection.number,
    starts_at: iso(starts, Math.min),
    ends_at: iso(ends, Math.max),
    waves: selection.waves.map((wave) => ({
      id: wave.id,
      basket: wave.basket,
      starts_at: wave.startsAt.toISOString(),
      ends_at: wave.endsAt.toISOString(),
      status: wave.status,
    })),
  };
}
