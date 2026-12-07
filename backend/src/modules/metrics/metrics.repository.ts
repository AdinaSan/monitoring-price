import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { metrics } from '../../database/schema';

export type MetricRecord = typeof metrics.$inferSelect;
export type MetricValues = Omit<
  typeof metrics.$inferInsert,
  'id' | 'createdAt' | 'updatedAt' | 'updatedBy' | 'archivedAt'
>;

/** Метрики в БД: правки стандартных и свои метрики (BE-5.17). */
@Injectable()
export class MetricsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Все записи, включая удалённые (архив): код уникален навсегда. */
  list(executor: DbExecutor = this.db): Promise<MetricRecord[]> {
    return executor.select().from(metrics).orderBy(asc(metrics.createdAt));
  }

  async find(
    code: string,
    executor: DbExecutor = this.db,
  ): Promise<MetricRecord | undefined> {
    const [row] = await executor
      .select()
      .from(metrics)
      .where(eq(metrics.code, code));
    return row;
  }

  /** Запись под блокировкой — для правки в транзакции. */
  async findForUpdate(
    tx: DbExecutor,
    code: string,
  ): Promise<MetricRecord | undefined> {
    const [row] = await tx
      .select()
      .from(metrics)
      .where(eq(metrics.code, code))
      .for('update');
    return row;
  }

  async insert(
    tx: DbExecutor,
    values: MetricValues,
    actor: { actorId: string; now: Date },
  ): Promise<MetricRecord> {
    const [row] = await tx
      .insert(metrics)
      .values({
        ...values,
        updatedBy: actor.actorId,
        createdAt: actor.now,
        updatedAt: actor.now,
      })
      .returning();
    if (row === undefined)
      throw new Error(`Metric ${values.code} was not saved`);
    return row;
  }

  async update(
    tx: DbExecutor,
    id: string,
    values: Partial<MetricValues> & { archivedAt?: Date | null },
    actor: { actorId: string; now: Date },
  ): Promise<MetricRecord> {
    const [row] = await tx
      .update(metrics)
      .set({ ...values, updatedBy: actor.actorId, updatedAt: actor.now })
      .where(eq(metrics.id, id))
      .returning();
    if (row === undefined) throw new Error(`Metric ${id} was not updated`);
    return row;
  }
}
