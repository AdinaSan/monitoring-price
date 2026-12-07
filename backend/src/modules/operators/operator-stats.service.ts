import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { parseLocalDate } from '../dashboard/domain/collection-days';
import { storeRef } from '../dashboard/dto/dashboard-common.dto';
import {
  addDays,
  formatLocalDate,
  type LocalDate,
} from '../waves/schedule/local-date';
import { startOfLocalDay } from '../waves/schedule/time-zone';
import {
  bucketsOf,
  mergeDays,
  monthRange,
  previousRange,
  totalsOf,
} from './domain/operator-stats';
import {
  type OperatorCalendar,
  type OperatorStats,
  type OperatorStatsQuery,
  STATS_STORES_LIMIT,
} from './dto/operator-stats.dto';
import {
  type InstantRange,
  OperatorStatsRepository,
} from './operator-stats.repository';

interface DateRange {
  from: LocalDate;
  to: LocalDate;
}

/** Статистика и календарь визитов оператора (BE-5.13), дни — по `APP_TZ`. */
@Injectable()
export class OperatorStatsService {
  constructor(
    private readonly repository: OperatorStatsRepository,
    private readonly config: AppConfigService,
  ) {}

  async stats(
    operatorId: string,
    query: OperatorStatsQuery,
  ): Promise<OperatorStats> {
    const range = {
      from: parseLocalDate(query.from),
      to: parseLocalDate(query.to),
    };
    const previous = previousRange(range);
    const [current, before, stores] = await Promise.all([
      this.days(operatorId, range),
      this.days(operatorId, previous),
      this.repository.visitsByStore(
        operatorId,
        this.instants(range),
        STATS_STORES_LIMIT,
      ),
    ]);
    return {
      from: query.from,
      to: query.to,
      group_by: query.group_by,
      totals: totalsOf(current.values()),
      previous: {
        from: formatLocalDate(previous.from),
        to: formatLocalDate(previous.to),
        ...totalsOf(before.values()),
      },
      buckets: bucketsOf(range, query.group_by, current),
      stores: stores.map((row) => ({
        store: storeRef(row.store),
        visits: row.visits,
        visit_minutes_total: Math.round(row.minutes),
      })),
    };
  }

  async calendar(operatorId: string, month: string): Promise<OperatorCalendar> {
    const days = await this.days(operatorId, monthRange(month));
    return {
      month,
      days: [...days.values()]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((day) => ({
          date: day.date,
          visits: day.visits,
          visit_minutes_total: Math.round(day.minutes),
          rows_checked: day.rows,
        })),
    };
  }

  private async days(operatorId: string, range: DateRange) {
    const timeZone = this.config.get('APP_TZ');
    const instants = this.instants(range);
    const [visits, rows] = await Promise.all([
      this.repository.visitsByDay(operatorId, instants, timeZone),
      this.repository.rowsByDay(operatorId, instants, timeZone),
    ]);
    return mergeDays(visits, rows);
  }

  private instants(range: DateRange): InstantRange {
    const timeZone = this.config.get('APP_TZ');
    return {
      from: startOfLocalDay(range.from, timeZone),
      to: startOfLocalDay(addDays(range.to, 1), timeZone),
    };
  }
}
