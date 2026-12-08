import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { dashboardLayouts } from '../../../database/schema';
import type { LayoutWidget } from './dto/dashboard-layout.dto';

export interface StoredLayout {
  /** Как лежит в БД: проверяется схемой при чтении. */
  widgets: unknown;
  updatedAt: Date;
}

/** Раскладки дашборда (`dashboard_layouts`): одна строка на пользователя. */
@Injectable()
export class DashboardLayoutRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async find(userId: string): Promise<StoredLayout | undefined> {
    const [row] = await this.db
      .select({
        widgets: dashboardLayouts.widgets,
        updatedAt: dashboardLayouts.updatedAt,
      })
      .from(dashboardLayouts)
      .where(eq(dashboardLayouts.userId, userId));
    return row;
  }

  async save(
    userId: string,
    widgets: readonly LayoutWidget[],
    now: Date,
  ): Promise<Date> {
    const [row] = await this.db
      .insert(dashboardLayouts)
      .values({ userId, widgets, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: dashboardLayouts.userId,
        set: { widgets, updatedAt: now },
      })
      .returning({ updatedAt: dashboardLayouts.updatedAt });
    if (row === undefined) throw new Error('Layout upsert returned no row');
    return row.updatedAt;
  }

  async remove(userId: string): Promise<void> {
    await this.db
      .delete(dashboardLayouts)
      .where(eq(dashboardLayouts.userId, userId));
  }
}
