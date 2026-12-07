import { Inject, Injectable } from '@nestjs/common';
import { and, asc, inArray, isNull, lt } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { photos } from '../../database/schema';

export interface ExpiredPhoto {
  id: string;
  fileKey: string;
  thumbnailKey: string | null;
}

/** Выборка и пометка фото с истёкшим сроком хранения (BE-4.10). */
@Injectable()
export class PhotoRetentionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Самые старые фото, загруженные раньше `cutoff`, у которых файл ещё не удалён. */
  expired(cutoff: Date, limit: number): Promise<ExpiredPhoto[]> {
    return this.db
      .select({
        id: photos.id,
        fileKey: photos.fileKey,
        thumbnailKey: photos.thumbnailKey,
      })
      .from(photos)
      .where(and(isNull(photos.fileDeletedAt), lt(photos.createdAt, cutoff)))
      .orderBy(asc(photos.createdAt))
      .limit(limit);
  }

  /** Запись о фото остаётся (история, привязка к строкам), файла больше нет. */
  async markDeleted(ids: readonly string[], now: Date): Promise<void> {
    if (ids.length === 0) return;
    await this.db
      .update(photos)
      .set({ fileDeletedAt: now, updatedAt: now })
      .where(and(inArray(photos.id, [...ids]), isNull(photos.fileDeletedAt)));
  }
}
