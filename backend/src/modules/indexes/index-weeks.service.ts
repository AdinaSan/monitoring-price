import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../access/region-scope';
import type { ActiveMetrics } from './domain/index-metrics';
import { weekCandidates } from './domain/week-candidates';
import type { IndexWave } from './domain/index-wave';
import {
  type IndexRows,
  IndexRowsService,
  type RowsOptions,
} from './index-rows.service';

/** Неделя корзины для индексов: по каким сборам посчитана и их строки. */
export interface WeekRows extends IndexRows {
  /** Представитель недели (собранный) и загруженные из Excel сборы. */
  waves: readonly IndexWave[];
}

/**
 * Неделя корзины в недельных видах индексов. У корзины бывает несколько сборов за ISO-неделю, но
 * неделю представляет один: последний по старту, у которого в запрошенном режиме есть цена в PI;
 * цен нет ни в одном — последний начатый. Строки разных сборов не смешиваются.
 */
@Injectable()
export class IndexWeeksService {
  constructor(private readonly source: IndexRowsService) {}

  /** `members` — все сборы одной корзины за одну неделю. */
  async rows(
    members: readonly IndexWave[],
    options: RowsOptions,
    scope: RegionScope,
    metrics: ActiveMetrics,
  ): Promise<WeekRows> {
    const [latest = [], ...earlier] = weekCandidates(members);
    const load = async (waves: readonly IndexWave[]): Promise<WeekRows> => ({
      waves,
      ...(await this.source.rows(waves, options, scope, metrics)),
    });
    const fallback = await load(latest);
    if (fallback.hasCollectedPrices) return fallback;
    for (const waves of earlier) {
      const week = await load(waves);
      if (week.hasCollectedPrices) return week;
    }
    return fallback;
  }
}
