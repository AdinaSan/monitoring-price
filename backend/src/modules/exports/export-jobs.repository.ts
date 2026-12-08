import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { ExportStatus, type PhotoLinkMode } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { exportJobs, exportPhotoLinks, users } from '../../database/schema';
import type { ExportParams } from './dto/export.dto';

/** Сколько выгрузок показывать в истории. */
export const EXPORT_HISTORY_LIMIT = 50;

export type ExportJobRecord = typeof exportJobs.$inferSelect;

/** Выгрузки xlsx (`export_jobs`, BE-5.10): очередь, история, повтор, отзыв ссылок. */
@Injectable()
export class ExportJobsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async create(values: {
    params: ExportParams;
    isDraft: boolean;
    photoLinkMode: PhotoLinkMode;
    createdBy: string;
    now: Date;
  }): Promise<ExportJobRecord> {
    const [row] = await this.db
      .insert(exportJobs)
      .values({
        params: values.params,
        isDraft: values.isDraft,
        photoLinkMode: values.photoLinkMode,
        createdBy: values.createdBy,
        updatedBy: values.createdBy,
        createdAt: values.now,
        updatedAt: values.now,
      })
      .returning();
    if (row === undefined) throw new Error('Export job was not created');
    return row;
  }

  /** История: своя — у всех, все выгрузки — у суперадмина. */
  list(createdBy: string | null) {
    return this.db
      .select({ job: exportJobs, authorName: users.fullName })
      .from(exportJobs)
      .innerJoin(users, eq(users.id, exportJobs.createdBy))
      .where(
        createdBy === null ? undefined : eq(exportJobs.createdBy, createdBy),
      )
      .orderBy(desc(exportJobs.createdAt))
      .limit(EXPORT_HISTORY_LIMIT);
  }

  async find(id: string) {
    const [row] = await this.db
      .select({ job: exportJobs, authorName: users.fullName })
      .from(exportJobs)
      .innerJoin(users, eq(users.id, exportJobs.createdBy))
      .where(eq(exportJobs.id, id));
    return row;
  }

  /** Взять задачу в работу: только из очереди, атомарно (несколько инстансов не возьмут одну). */
  async claim(
    id: string | null,
    now: Date,
  ): Promise<ExportJobRecord | undefined> {
    const target =
      id === null
        ? sql`${exportJobs.id} = (select ${exportJobs.id} from ${exportJobs} where ${exportJobs.status} = ${ExportStatus.Queued} order by ${exportJobs.createdAt} limit 1 for update skip locked)`
        : and(
            eq(exportJobs.id, id),
            eq(exportJobs.status, ExportStatus.Queued),
          );
    const [row] = await this.db
      .update(exportJobs)
      .set({
        status: ExportStatus.Running,
        startedAt: now,
        attempts: sql`${exportJobs.attempts} + 1`,
        errorMessage: null,
        updatedAt: now,
      })
      .where(target)
      .returning();
    return row;
  }

  async complete(id: string, fileKey: string, now: Date): Promise<void> {
    await this.db
      .update(exportJobs)
      .set({
        status: ExportStatus.Completed,
        fileKey,
        finishedAt: now,
        updatedAt: now,
      })
      .where(eq(exportJobs.id, id));
  }

  async fail(id: string, message: string, now: Date): Promise<void> {
    await this.db
      .update(exportJobs)
      .set({
        status: ExportStatus.Failed,
        errorMessage: message,
        finishedAt: now,
        updatedAt: now,
      })
      .where(eq(exportJobs.id, id));
  }

  /**
   * «Повторить» упавшую выгрузку; `false` — она не в статусе `failed`. Текст прошлой ошибки
   * снимается сразу: `error_message` по контракту есть только у `failed`.
   */
  async requeue(id: string, actorId: string, now: Date): Promise<boolean> {
    const rows = await this.db
      .update(exportJobs)
      .set({
        status: ExportStatus.Queued,
        errorMessage: null,
        finishedAt: null,
        updatedAt: now,
        updatedBy: actorId,
      })
      .where(
        and(eq(exportJobs.id, id), eq(exportJobs.status, ExportStatus.Failed)),
      )
      .returning({ id: exportJobs.id });
    return rows.length > 0;
  }

  /** Отозвать временные ссылки на фото выгрузки досрочно (BE-5.11). */
  async revokeLinks(id: string, actorId: string, now: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(exportJobs)
        .set({
          linksRevokedAt: now,
          linksRevokedBy: actorId,
          updatedAt: now,
          updatedBy: actorId,
        })
        .where(eq(exportJobs.id, id));
      await tx
        .update(exportPhotoLinks)
        .set({ revokedAt: now })
        .where(
          and(
            eq(exportPhotoLinks.exportJobId, id),
            sql`${exportPhotoLinks.revokedAt} is null`,
          ),
        );
    });
  }
}
