import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { regions, userRegions } from '../../database/schema';

@Injectable()
export class UserRegionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Назначенные пользователю регионы (без архивных). */
  async findRegionIds(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .innerJoin(regions, eq(regions.id, userRegions.regionId))
      .where(and(eq(userRegions.userId, userId), isNull(regions.archivedAt)));
    return rows.map((row) => row.regionId);
  }
}
