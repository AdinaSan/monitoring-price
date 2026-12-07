import { Inject, Injectable } from '@nestjs/common';
import { alias } from 'drizzle-orm/pg-core';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  inArray,
  notInArray,
  type SQL,
} from 'drizzle-orm';
import { MarketStatus, type WaveStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  basketVersions,
  baskets,
  chains,
  tasks,
  users,
  waveCompetitors,
  waves,
} from '../../../database/schema';
import type { RegionScope } from '../../access/region-scope';

export type WaveRow = typeof waves.$inferSelect;

export interface WaveRecord {
  wave: WaveRow;
  basket: { id: string; code: string; name: string };
  version: number;
  closedByName: string | null;
}

export interface WaveListFilter {
  basketId?: string;
  isoYear?: number;
  number?: number;
  status?: WaveStatus;
  regionId?: string;
  scope: RegionScope;
  limit: number;
  offset: number;
}

/** Счётчики заданий по статусам: волна → статус → количество. */
export type StatusCounts = Map<string, Map<MarketStatus, number>>;

const closers = alias(users, 'closers');

/** Чтение волн для админки (S2/S3: дашборд, волны, проверка). Только SELECT. */
@Injectable()
export class WavesQueryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: WaveListFilter,
  ): Promise<{ rows: WaveRecord[]; total: number }> {
    const where = and(
      filter.basketId === undefined
        ? undefined
        : eq(waves.basketId, filter.basketId),
      filter.isoYear === undefined
        ? undefined
        : eq(waves.isoYear, filter.isoYear),
      filter.number === undefined ? undefined : eq(waves.number, filter.number),
      filter.status === undefined ? undefined : eq(waves.status, filter.status),
      this.visible(filter.scope, filter.regionId),
    );
    const [rows, [total]] = await Promise.all([
      this.query()
        .where(where)
        .orderBy(desc(waves.startsAt), asc(baskets.code))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(waves).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(id: string): Promise<WaveRecord | undefined> {
    const [row] = await this.query().where(eq(waves.id, id));
    return row;
  }

  /** Есть ли у волны задания в зоне видимости (у суперадмина — всегда true). */
  async isVisible(waveId: string, scope: RegionScope): Promise<boolean> {
    if (scope.allRegions) {
      return true;
    }
    const [row] = await this.db
      .select({ id: waves.id })
      .from(waves)
      .where(and(eq(waves.id, waveId), this.visible(scope, undefined)));
    return row !== undefined;
  }

  /** Есть ли у волны задания вне зоны видимости (досрочное закрытие затронет чужие регионы). */
  async hasTasksOutside(waveId: string, scope: RegionScope): Promise<boolean> {
    if (scope.allRegions) {
      return false;
    }
    const assigned = scope.assignedRegionIds;
    const [row] = await this.db
      .select({ value: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.waveId, waveId),
          assigned.length === 0
            ? undefined
            : notInArray(tasks.regionId, assigned),
        ),
      );
    return (row?.value ?? 0) > 0;
  }

  async statusCounts(
    waveIds: readonly string[],
    scope: RegionScope,
    regionId?: string,
  ): Promise<StatusCounts> {
    const counts: StatusCounts = new Map();
    if (waveIds.length === 0) {
      return counts;
    }
    const rows = await this.db
      .select({ waveId: tasks.waveId, status: tasks.status, value: count() })
      .from(tasks)
      .where(
        and(
          inArray(tasks.waveId, [...waveIds]),
          scope.whereRegion(tasks.regionId),
          regionId === undefined ? undefined : eq(tasks.regionId, regionId),
        ),
      )
      .groupBy(tasks.waveId, tasks.status);
    for (const row of rows) {
      const byStatus =
        counts.get(row.waveId) ?? new Map<MarketStatus, number>();
      byStatus.set(row.status, row.value);
      counts.set(row.waveId, byStatus);
    }
    return counts;
  }

  competitors(waveId: string) {
    return this.db
      .select({ chainId: chains.id, name: chains.name, kind: chains.kind })
      .from(waveCompetitors)
      .innerJoin(chains, eq(chains.id, waveCompetitors.chainId))
      .where(eq(waveCompetitors.waveId, waveId))
      .orderBy(asc(chains.name));
  }

  private query() {
    return this.db
      .select({
        wave: waves,
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        version: basketVersions.version,
        closedByName: closers.fullName,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(basketVersions, eq(basketVersions.id, waves.basketVersionId))
      .leftJoin(closers, eq(closers.id, waves.closedBy));
  }

  /** Волна видна, если у неё есть задания в зоне видимости (и в регионе фильтра). */
  private visible(
    scope: RegionScope,
    regionId: string | undefined,
  ): SQL | undefined {
    if (scope.allRegions && regionId === undefined) {
      return undefined;
    }
    return exists(
      this.db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.waveId, waves.id),
            scope.whereRegion(tasks.regionId),
            regionId === undefined ? undefined : eq(tasks.regionId, regionId),
          ),
        ),
    );
  }
}
