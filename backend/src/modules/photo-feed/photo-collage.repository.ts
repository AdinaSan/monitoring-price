import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  chains,
  photos,
  rowPhotos,
  skus,
  stores,
  taskRows,
  tasks,
  users,
} from '../../database/schema';
import { visibleRegion } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';

/** Коллаж по SKU (BE-5.12): строки SKU по маркетам волны и их фото. */
@Injectable()
export class PhotoCollageRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async sku(skuId: string) {
    const [row] = await this.db
      .select({ id: skus.id, code: skus.code, name: skus.name })
      .from(skus)
      .where(eq(skus.id, skuId));
    return row;
  }

  /** Строки SKU в видимых маркетах волны — по сети и маркету. */
  rows(waveId: string, skuId: string, visibility: WaveVisibility) {
    return this.db
      .select({
        rowId: taskRows.id,
        status: taskRows.status,
        shelfPrice: taskRows.shelfPrice,
        regularPrice: taskRows.regularPrice,
        isPromo: taskRows.isPromo,
        taskId: tasks.id,
        regionId: tasks.regionId,
        store: {
          id: stores.id,
          name: stores.name,
          chainName: chains.name,
          kind: chains.kind,
        },
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(
        and(
          eq(tasks.waveId, waveId),
          eq(taskRows.skuId, skuId),
          visibleRegion(visibility),
        ),
      )
      .orderBy(asc(chains.name), asc(stores.name), asc(stores.id));
  }

  /** Фото строк (файл не удалён по сроку хранения) — новые первыми. */
  photos(rowIds: readonly string[]) {
    if (rowIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        rowId: rowPhotos.rowId,
        id: photos.id,
        takenAt: photos.takenAt,
        uploadedAt: photos.createdAt,
        operator: { id: users.id, fullName: users.fullName },
      })
      .from(rowPhotos)
      .innerJoin(photos, eq(photos.id, rowPhotos.photoId))
      .innerJoin(users, eq(users.id, photos.operatorId))
      .where(
        and(
          inArray(rowPhotos.rowId, [...rowIds]),
          isNull(photos.fileDeletedAt),
        ),
      )
      .orderBy(desc(photos.createdAt), desc(photos.id));
  }
}
