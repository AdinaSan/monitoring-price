import { Inject, Injectable } from '@nestjs/common';
import { count, countDistinct, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../../database/database.constants';
import type { Database } from '../../../../database/database.types';
import { chains, stores, taskLocks, tasks } from '../../../../database/schema';
import type { RegionScope } from '../../../access/region-scope';
import { chainRef } from '../../../analytics/dto/analytics-refs.dto';
import { RegionsService } from '../../../regions/regions.service';
import { visibleTasksOf } from '../../../wave-weeks/task-visibility';
import { visitMinutes } from '../../common/operator-activity.repository';
import {
  waveIdsOf,
  WidgetWavesService,
} from '../../common/widget-waves.service';
import { emptyUnless } from '../../domain/empty-reason';
import { WidgetEmptyReason, WidgetType } from '../../widget.enums';
import type {
  OperatorVisitsQuery,
  OperatorVisitsWidgetData,
} from './operator-visits.dto';

/** «Где собирали» (BE-7.04): визиты операторов в маркеты волны — по маркетам и регионам. */
@Injectable()
export class OperatorVisitsWidget {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly waves: WidgetWavesService,
    private readonly regions: RegionsService,
  ) {}

  async load(
    query: OperatorVisitsQuery,
    scope: RegionScope,
  ): Promise<OperatorVisitsWidgetData> {
    const selected = await this.waves.resolve(query, scope);
    const visits = count();
    const rows = await this.db
      .select({
        storeId: stores.id,
        storeName: stores.name,
        chainId: chains.id,
        chainName: chains.name,
        chainKind: chains.kind,
        regionId: tasks.regionId,
        visits,
        operators: countDistinct(taskLocks.lockedBy),
        minutes: visitMinutes,
      })
      .from(taskLocks)
      .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(visibleTasksOf(waveIdsOf(selected), selected.visibility))
      .groupBy(
        stores.id,
        stores.name,
        chains.id,
        chains.name,
        chains.kind,
        tasks.regionId,
      )
      .orderBy(desc(visits), stores.name);
    const byRegion = new Map<
      string,
      { stores: number; visits: number; minutes: number }
    >();
    for (const row of rows) {
      const known = byRegion.get(row.regionId) ?? {
        stores: 0,
        visits: 0,
        minutes: 0,
      };
      byRegion.set(row.regionId, {
        stores: known.stores + 1,
        visits: known.visits + row.visits,
        minutes: known.minutes + row.minutes,
      });
    }
    const regions = await this.regions.findExisting([...byRegion.keys()]);
    return {
      type: WidgetType.OperatorVisits,
      empty_reason: emptyUnless(
        rows.length > 0,
        selected.waves,
        WidgetEmptyReason.NoVisits,
      ),
      wave: selected.wave,
      total_visits: rows.reduce((total, row) => total + row.visits, 0),
      regions: regions
        .flatMap((region) => {
          const totals = byRegion.get(region.id);
          return totals === undefined
            ? []
            : [{ region, ...totals, minutes: Math.round(totals.minutes) }];
        })
        .sort((a, b) => b.visits - a.visits),
      stores: rows.slice(0, query.limit).map((row) => ({
        store: { id: row.storeId, name: row.storeName },
        chain: chainRef(row),
        region_id: row.regionId,
        operators: row.operators,
        visits: row.visits,
        minutes: Math.round(row.minutes),
      })),
    };
  }
}
