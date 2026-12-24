import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../common/enums';
import { Clock } from '../../common/time/clock';
import type { RegionScope } from '../access/region-scope';
import { ParametersService } from '../parameters/parameters.service';
import type { WaveWeekQuery } from '../wave-weeks/dto/wave-week.dto';
import {
  toWaveWeekDto,
  waveIdsOf,
  WaveWeeksService,
} from '../wave-weeks/wave-weeks.service';
import { DashboardMarketsRepository } from './dashboard-markets.repository';
import { storeRef } from './dto/dashboard-common.dto';
import type {
  DashboardLive,
  DashboardLiveQuery,
} from './dto/dashboard-live.dto';
import type { DashboardMatrix, MatrixRow } from './dto/dashboard-matrix.dto';

const NO_ROWS = { total: 0, marked: 0 };

/** Матрица покрытия и «Сейчас в маркетах» (BE-5.09). */
@Injectable()
export class DashboardMarketsService {
  constructor(
    private readonly weeks: WaveWeeksService,
    private readonly repository: DashboardMarketsRepository,
    private readonly parameters: ParametersService,
    private readonly clock: Clock,
  ) {}

  async matrix(
    query: WaveWeekQuery,
    scope: RegionScope,
  ): Promise<DashboardMatrix> {
    const selection = await this.weeks.resolve(
      {
        waveId: query.wave_id,
        isoYear: query.iso_year,
        number: query.number,
        regionId: query.region_id,
      },
      scope,
    );
    if (selection === null) return { wave: null, items: [] };
    const tasks = await this.repository.matrixTasks(
      waveIdsOf(selection),
      selection.visibility,
    );
    const counts = await this.repository.rowCounts(
      tasks.map((task) => task.taskId),
    );
    const byStore = new Map<string, MatrixRow>();
    for (const task of tasks) {
      const row = byStore.get(task.store.id) ?? {
        store: storeRef(task.store),
        region_id: task.regionId,
        cells: [],
      };
      const rows = counts.get(task.taskId) ?? NO_ROWS;
      row.cells.push({
        wave_id: task.waveId,
        basket_id: task.basketId,
        task_id: task.taskId,
        status: task.status,
        operator:
          task.operatorId === null || task.operatorName === null
            ? null
            : { id: task.operatorId, full_name: task.operatorName },
        rows_total: rows.total,
        rows_marked: rows.marked,
      });
      byStore.set(task.store.id, row);
    }
    return { wave: toWaveWeekDto(selection), items: [...byStore.values()] };
  }

  async live(
    query: DashboardLiveQuery,
    scope: RegionScope,
  ): Promise<DashboardLive> {
    if (query.region_id !== undefined) scope.assertRegion(query.region_id);
    const now = this.clock.now();
    const [locks, timeout, reminder] = await Promise.all([
      this.repository.liveLocks({ scope, regionId: query.region_id }, now),
      this.parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
      this.parameters.getInteger(SystemParameterKey.LockReminderMinutes),
    ]);
    return {
      server_time: now.toISOString(),
      lock_timeout_minutes: timeout,
      lock_reminder_minutes: reminder,
      items: locks.map((lock) => ({
        task_id: lock.taskId,
        operator: { id: lock.operator.id, full_name: lock.operator.fullName },
        store: storeRef(lock.store),
        basket: lock.basket,
        wave: {
          id: lock.wave.id,
          iso_year: lock.wave.isoYear,
          number: lock.wave.number,
        },
        region_id: lock.regionId,
        locked_at: lock.lockedAt.toISOString(),
        last_activity_at: lock.lastActivityAt.toISOString(),
        expires_at: lock.expiresAt.toISOString(),
      })),
    };
  }
}
