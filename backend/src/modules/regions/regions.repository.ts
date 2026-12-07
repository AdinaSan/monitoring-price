import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { regions } from '../../database/schema';
import type { RegionScope } from '../access/region-scope';

const REGION_COLUMNS = {
  id: regions.id,
  nameRu: regions.nameRu,
  nameUz: regions.nameUz,
  nameEn: regions.nameEn,
};

export interface RegionRow {
  id: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
}

@Injectable()
export class RegionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Действующие регионы в зоне видимости, в порядке показа. */
  findVisible(scope: RegionScope): Promise<RegionRow[]> {
    return this.findWhere(scope.whereRegion(regions.id));
  }

  findByIds(ids: readonly string[]): Promise<RegionRow[]> {
    return ids.length === 0
      ? Promise.resolve([])
      : this.findWhere(inArray(regions.id, [...ids]));
  }

  async findById(id: string): Promise<RegionRow | undefined> {
    const [row] = await this.findWhere(eq(regions.id, id));
    return row;
  }

  private findWhere(condition: SQL | undefined): Promise<RegionRow[]> {
    return this.db
      .select(REGION_COLUMNS)
      .from(regions)
      .where(and(isNull(regions.archivedAt), condition))
      .orderBy(asc(regions.sortOrder), asc(regions.nameRu));
  }
}
