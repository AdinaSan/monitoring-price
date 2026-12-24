import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock';
import type { RegionScope } from '../access/region-scope';
import { percent } from '../dashboard/domain/progress';
import { storeRef } from '../dashboard/dto/dashboard-common.dto';
import {
  toWaveWeekDto,
  waveIdsOf,
  WaveWeeksService,
} from '../wave-weeks/wave-weeks.service';
import type {
  CurrentMarket,
  OperatorActivity,
  OperatorMarkets,
  OperatorMarketsQuery,
} from './dto/operator-activity.dto';
import { OperatorActivityRepository } from './operator-activity.repository';

type LockRow = Awaited<
  ReturnType<OperatorActivityRepository['currentLocks']>
>[number];

/**
 * Работа операторов (BE-5.13): где оператор сейчас, его маркеты и доля предупреждений
 * в последней волне (ISO-неделя, Q-07) в регионах пользователя.
 */
@Injectable()
export class OperatorActivityService {
  constructor(
    private readonly repository: OperatorActivityRepository,
    private readonly weeks: WaveWeeksService,
    private readonly clock: Clock,
  ) {}

  /** Колонки списка для страницы операторов — фиксированное число запросов на страницу. */
  async forOperators(
    operatorIds: readonly string[],
    scope: RegionScope,
  ): Promise<Map<string, OperatorActivity>> {
    const selection = await this.weeks.resolve({}, scope);
    const waveIds = waveIdsOf(selection);
    const [locks, weekTasks, weekRows] = await Promise.all([
      this.repository.currentLocks(operatorIds, this.clock.now()),
      this.repository.weekTasks(operatorIds, waveIds),
      this.repository.weekRows(operatorIds, waveIds),
    ]);
    return new Map(
      operatorIds.map((id) => {
        const lock = locks.find((row) => row.operatorId === id);
        const rows = weekRows.find((row) => row.operatorId === id);
        return [
          id,
          {
            current_market: lock === undefined ? null : currentMarket(lock),
            wave:
              selection === null
                ? null
                : { iso_year: selection.isoYear, number: selection.number },
            markets: weekTasks.filter((task) => task.operatorId === id).length,
            rows_checked: rows?.rows ?? 0,
            warning_share_percent: percent(
              rows?.withWarnings ?? 0,
              rows?.rows ?? 0,
            ),
          },
        ];
      }),
    );
  }

  /** «Маркеты за волну» в профиле и где оператор сейчас. */
  async markets(
    operatorId: string,
    query: OperatorMarketsQuery,
    scope: RegionScope,
  ): Promise<OperatorMarkets> {
    const selection = await this.weeks.resolve(
      { isoYear: query.iso_year, number: query.number },
      scope,
    );
    const [locks, weekTasks] = await Promise.all([
      this.repository.currentLocks([operatorId], this.clock.now()),
      this.repository.weekTasks([operatorId], waveIdsOf(selection)),
    ]);
    const details = await this.repository.marketDetails(
      weekTasks.map((task) => task.taskId),
    );
    const [lock] = locks;
    return {
      wave: selection === null ? null : toWaveWeekDto(selection),
      current_market: lock === undefined ? null : currentMarket(lock),
      items: details
        .filter((task) => scope.includes(task.regionId))
        .map((task) => {
          const assigned = task.operatorId === operatorId;
          return {
            task_id: task.taskId,
            wave_id: task.waveId,
            store: storeRef(task.store),
            basket: task.basket,
            region_id: task.regionId,
            status: task.status,
            assigned,
            assignment_kind: assigned ? task.assignmentKind : null,
            rows_total: task.rowsTotal,
            rows_marked: task.rowsMarked,
          };
        }),
    };
  }
}

function currentMarket(lock: LockRow): CurrentMarket {
  return {
    task_id: lock.taskId,
    store: storeRef(lock.store),
    basket: lock.basket,
    locked_at: lock.lockedAt.toISOString(),
    expires_at: lock.expiresAt.toISOString(),
  };
}
