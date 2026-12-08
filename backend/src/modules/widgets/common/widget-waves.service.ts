import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../access/region-scope';
import { WavePeriodsService } from '../../analytics/wave-periods.service';
import type { WaveWeekDto } from '../../wave-weeks/dto/wave-week.dto';
import {
  toWaveWeekDto,
  WaveWeeksService,
} from '../../wave-weeks/wave-weeks.service';
import type {
  WaveVisibility,
  WeekWave,
} from '../../wave-weeks/wave-weeks.repository';

/** Выбор волны волнового виджета (поля query). */
export interface WidgetWaveRequest {
  wave_id?: string;
  iso_year?: number;
  number?: number;
  region_id?: string;
  basket_id?: string;
}

/** Выбранные волны (после фильтра корзины) и видимость заданий. */
export interface WidgetWaves {
  waves: WeekWave[];
  visibility: WaveVisibility;
  /** Неделя для ответа; `null` — видимых волн нет. */
  wave: WaveWeekDto | null;
}

/**
 * Волны волнового виджета (BE-7.04) — как на дашборде (Q-07): неделя самой поздней видимой волны,
 * `iso_year` + `number` или `wave_id`. С `basket_id` без явного выбора — последняя волна этой
 * корзины (у корзины раз в 2 недели или в месяц последняя неделя может быть без неё).
 */
@Injectable()
export class WidgetWavesService {
  constructor(
    private readonly weeks: WaveWeeksService,
    private readonly periods: WavePeriodsService,
  ) {}

  async resolve(
    query: WidgetWaveRequest,
    scope: RegionScope,
  ): Promise<WidgetWaves> {
    const waveId = await this.waveIdOf(query, scope);
    const selection = await this.weeks.resolve(
      {
        waveId,
        isoYear: query.iso_year,
        number: query.number,
        regionId: query.region_id,
      },
      scope,
    );
    const visibility = selection?.visibility ?? {
      scope,
      regionId: query.region_id,
    };
    if (selection === null) return { waves: [], visibility, wave: null };
    const waves = selection.waves.filter(
      (wave) =>
        query.basket_id === undefined || wave.basket.id === query.basket_id,
    );
    return {
      waves,
      visibility,
      wave: toWaveWeekDto({ ...selection, waves }),
    };
  }

  private async waveIdOf(
    query: WidgetWaveRequest,
    scope: RegionScope,
  ): Promise<string | undefined> {
    if (
      query.wave_id !== undefined ||
      query.iso_year !== undefined ||
      query.basket_id === undefined
    ) {
      return query.wave_id;
    }
    return this.periods.latestWaveId(
      { regionId: query.region_id, basketId: query.basket_id },
      scope,
    );
  }
}

export function waveIdsOf(waves: WidgetWaves): string[] {
  return waves.waves.map((wave) => wave.id);
}
