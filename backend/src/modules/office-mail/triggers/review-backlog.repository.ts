import { Inject, Injectable } from '@nestjs/common';
import { count, countDistinct, eq, and, ne } from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { regions, taskRows, tasks } from '../../../database/schema';
import type { LocalizedText } from '../../notification-templates/defaults';

export interface RegionBacklog {
  regionId: string;
  name: LocalizedText;
  markets: number;
  rows: number;
}

/**
 * Что ждёт проверки офиса: маркеты «Собрано» и их строки, ещё не «Проверено офисом»,
 * по регионам (для утренней сводки).
 */
@Injectable()
export class ReviewBacklogRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async byRegion(): Promise<RegionBacklog[]> {
    const rows = await this.db
      .select({
        regionId: tasks.regionId,
        ru: regions.nameRu,
        uz: regions.nameUz,
        en: regions.nameEn,
        markets: countDistinct(tasks.id),
        rows: count(taskRows.id),
      })
      .from(tasks)
      .innerJoin(regions, eq(regions.id, tasks.regionId))
      .innerJoin(
        taskRows,
        and(
          eq(taskRows.taskId, tasks.id),
          ne(taskRows.status, RowStatus.OfficeChecked),
        ),
      )
      .where(eq(tasks.status, MarketStatus.Collected))
      .groupBy(tasks.regionId, regions.nameRu, regions.nameUz, regions.nameEn);
    return rows.map((row) => ({
      regionId: row.regionId,
      name: { ru: row.ru, uz: row.uz, en: row.en },
      markets: row.markets,
      rows: row.rows,
    }));
  }
}
