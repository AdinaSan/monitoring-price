import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../../database/database.constants';
import type { Database } from '../../../../database/database.types';
import { chains, stores, taskRows, tasks } from '../../../../database/schema';
import type { RegionScope } from '../../../access/region-scope';
import { chainRef } from '../../../analytics/dto/analytics-refs.dto';
import { pricedRow } from '../../../analytics/observed-price';
import { percent } from '../../../dashboard/domain/progress';
import { visibleRegion } from '../../../wave-weeks/task-visibility';
import {
  waveIdsOf,
  WidgetWavesService,
} from '../../common/widget-waves.service';
import { EmptyReasonService } from '../../common/empty-reason.service';
import { WidgetType } from '../../widget.enums';
import type { PromoShareQuery, PromoShareWidgetData } from './promo-share.dto';

/** «Доля промо» (BE-7.04): позиции с ценой и по акции — по сетям за волну. */
@Injectable()
export class PromoShareWidget {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly waves: WidgetWavesService,
    private readonly empty: EmptyReasonService,
  ) {}

  async load(
    query: PromoShareQuery,
    scope: RegionScope,
  ): Promise<PromoShareWidgetData> {
    const selected = await this.waves.resolve(query, scope);
    const waveIds = waveIdsOf(selected);
    const rows =
      waveIds.length === 0
        ? []
        : await this.db
            .select({
              chainId: chains.id,
              chainName: chains.name,
              chainKind: chains.kind,
              rows: count(),
              promoRows:
                sql<number>`count(*) filter (where ${taskRows.isPromo})`.mapWith(
                  Number,
                ),
            })
            .from(taskRows)
            .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
            .innerJoin(stores, eq(stores.id, taskRows.storeId))
            .innerJoin(chains, eq(chains.id, stores.chainId))
            .where(
              and(
                inArray(tasks.waveId, waveIds),
                visibleRegion(selected.visibility),
                pricedRow(),
              ),
            )
            .groupBy(chains.id, chains.name, chains.kind);
    const share = (part: { rows: number; promoRows: number }) => ({
      rows: part.rows,
      promo_rows: part.promoRows,
      share_percent: percent(part.promoRows, part.rows),
    });
    const total = rows.reduce(
      (sum, row) => ({
        rows: sum.rows + row.rows,
        promoRows: sum.promoRows + row.promoRows,
      }),
      { rows: 0, promoRows: 0 },
    );
    const emptyReason = await this.empty.of({
      waveIds,
      visibility: selected.visibility,
      hasData: total.rows > 0,
    });
    return {
      type: WidgetType.PromoShare,
      empty_reason: emptyReason,
      wave: selected.wave,
      total: share(total),
      chains: rows
        .map((row) => ({ chain: chainRef(row), ...share(row) }))
        .sort(
          (a, b) =>
            (b.share_percent ?? 0) - (a.share_percent ?? 0) ||
            a.chain.name.localeCompare(b.chain.name),
        ),
    };
  }
}
