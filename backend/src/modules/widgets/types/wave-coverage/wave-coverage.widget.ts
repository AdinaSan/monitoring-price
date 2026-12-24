import { Inject, Injectable } from '@nestjs/common';
import { count, countDistinct } from 'drizzle-orm';
import { DRIZZLE } from '../../../../database/database.constants';
import type { Database } from '../../../../database/database.types';
import { tasks } from '../../../../database/schema';
import type { RegionScope } from '../../../access/region-scope';
import { percent, statusMap } from '../../../dashboard/domain/progress';
import { visibleTasksOf } from '../../../wave-weeks/task-visibility';
import type { WaveStatusCounts } from '../../../waves/dto/wave.dto';
import { toStatusCounts } from '../../../waves/queries/waves.mapper';
import {
  waveIdsOf,
  WidgetWavesService,
} from '../../common/widget-waves.service';
import { waveEntry } from '../../dto/wave-entry.dto';
import { emptyUnless } from '../../domain/empty-reason';
import { WidgetEmptyReason, WidgetType } from '../../widget.enums';
import type {
  WaveCoverageQuery,
  WaveCoverageWidgetData,
} from './wave-coverage.dto';

/** «Собрано»: оператор завершил сбор хотя бы раз. */
function coverage(tasks: WaveStatusCounts) {
  const collected = tasks.collected + tasks.rework + tasks.approved;
  return {
    tasks,
    collected_percent: percent(collected, tasks.total),
    approved_percent: percent(tasks.approved, tasks.total),
  };
}

/** «Покрытие волны» (BE-7.04): задания по статусам маркета — всего и по сборам. */
@Injectable()
export class WaveCoverageWidget {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly waves: WidgetWavesService,
  ) {}

  async load(
    query: WaveCoverageQuery,
    scope: RegionScope,
  ): Promise<WaveCoverageWidgetData> {
    // Покрытие — про текущий сбор: только что начатый показывается с нулём.
    const selected = await this.waves.resolve(query, scope, {
      preferPriced: false,
    });
    const where = visibleTasksOf(waveIdsOf(selected), selected.visibility);
    const [statuses, [stores]] = await Promise.all([
      this.db
        .select({ waveId: tasks.waveId, status: tasks.status, tasks: count() })
        .from(tasks)
        .where(where)
        .groupBy(tasks.waveId, tasks.status),
      this.db
        .select({ value: countDistinct(tasks.storeId) })
        .from(tasks)
        .where(where),
    ]);
    const countsOf = (waveId?: string) =>
      toStatusCounts(
        statusMap(
          statuses.filter(
            (row) => waveId === undefined || row.waveId === waveId,
          ),
        ),
      );
    return {
      type: WidgetType.WaveCoverage,
      empty_reason: emptyUnless(
        countsOf().total > 0,
        selected.waves,
        WidgetEmptyReason.NoCollections,
      ),
      wave: selected.wave,
      ...coverage(countsOf()),
      stores: stores?.value ?? 0,
      baskets: selected.waves.map((wave) => ({
        basket: wave.basket,
        ...waveEntry(wave),
        ...coverage(countsOf(wave.id)),
      })),
    };
  }
}
