import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  photos,
  rowPhotos,
  taskLocks,
  taskRows,
  tasks,
} from '../../database/schema';

export type PhotoRecord = typeof photos.$inferSelect;

export interface NewPhoto {
  id: string;
  taskId: string;
  operatorId: string;
  fileKey: string;
  thumbnailKey: string;
  mimeType: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  takenAt: Date | null;
  clientPhotoId: string;
  createdAt: Date;
}

/** Фото и их связи со строками (BE-4.04). */
@Injectable()
export class PhotosRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async byClientId(
    operatorId: string,
    clientPhotoId: string,
  ): Promise<PhotoRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(photos)
      .where(
        and(
          eq(photos.operatorId, operatorId),
          eq(photos.clientPhotoId, clientPhotoId),
        ),
      );
    return row;
  }

  async byId(id: string): Promise<PhotoRecord | undefined> {
    const [row] = await this.db.select().from(photos).where(eq(photos.id, id));
    return row;
  }

  /** Задания строк (строки должны быть из одного задания). */
  async taskIdsOfRows(rowIds: readonly string[]): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ taskId: taskRows.taskId })
      .from(taskRows)
      .where(inArray(taskRows.id, [...rowIds]));
    return rows.map((row) => row.taskId);
  }

  async countRows(rowIds: readonly string[]): Promise<number> {
    const rows = await this.db
      .select({ id: taskRows.id })
      .from(taskRows)
      .where(inArray(taskRows.id, [...rowIds]));
    return rows.length;
  }

  /** Кто держит (или держал последним) маркет задания и закрыт ли сбор. */
  async lastLockHolder(taskId: string) {
    const [lock] = await this.db
      .select({
        lockedBy: taskLocks.lockedBy,
        releasedAt: taskLocks.releasedAt,
      })
      .from(taskLocks)
      .where(eq(taskLocks.taskId, taskId))
      .orderBy(desc(taskLocks.lockedAt))
      .limit(1);
    const [task] = await this.db
      .select({ status: tasks.status })
      .from(tasks)
      .where(eq(tasks.id, taskId));
    return { lock, status: task?.status };
  }

  async insert(tx: DbExecutor, photo: NewPhoto): Promise<void> {
    await tx.insert(photos).values({ ...photo, updatedAt: photo.createdAt });
  }

  async link(
    tx: DbExecutor,
    photoId: string,
    rowIds: readonly string[],
  ): Promise<void> {
    if (rowIds.length === 0) return;
    await tx
      .insert(rowPhotos)
      .values(rowIds.map((rowId) => ({ rowId, photoId })))
      .onConflictDoNothing();
  }

  async rowIdsOf(photoId: string): Promise<string[]> {
    const rows = await this.db
      .select({ rowId: rowPhotos.rowId })
      .from(rowPhotos)
      .where(eq(rowPhotos.photoId, photoId))
      .orderBy(asc(rowPhotos.rowId));
    return rows.map((row) => row.rowId);
  }

  /** Живые фото строк (файл не удалён по сроку), по строке. */
  async forRows(rowIds: readonly string[], executor: DbExecutor = this.db) {
    if (rowIds.length === 0) return new Map<string, string[]>();
    const rows = await executor
      .select({ rowId: rowPhotos.rowId, photoId: photos.id })
      .from(rowPhotos)
      .innerJoin(photos, eq(photos.id, rowPhotos.photoId))
      .where(
        and(
          inArray(rowPhotos.rowId, [...rowIds]),
          isNull(photos.fileDeletedAt),
        ),
      )
      .orderBy(asc(photos.createdAt));
    const byRow = new Map<string, string[]>();
    for (const row of rows) {
      byRow.set(row.rowId, [...(byRow.get(row.rowId) ?? []), row.photoId]);
    }
    return byRow;
  }
}
