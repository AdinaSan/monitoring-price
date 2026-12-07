import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  inArray,
  isNull,
  type SQL,
} from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  baskets,
  chains,
  photos,
  rowPhotos,
  skus,
  stores,
  taskRows,
  tasks,
  users,
  waves,
} from '../../database/schema';
import { visibleRegion } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';

export interface PhotoFeedFilter {
  visibility: WaveVisibility;
  waveId?: string;
  storeId?: string;
  basketId?: string;
  skuId?: string;
  operatorId?: string;
  limit: number;
  offset: number;
}

const equal = (column: PgColumn, value: string | undefined): SQL | undefined =>
  value === undefined ? undefined : eq(column, value);

/** Лента фото (BE-5.12): фото с маркетом, волной и оператором; удалённые по сроку файлы не показываются. */
@Injectable()
export class PhotoFeedRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async page(filter: PhotoFeedFilter) {
    const where = this.where(filter);
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: photos.id,
          takenAt: photos.takenAt,
          uploadedAt: photos.createdAt,
          operator: { id: users.id, fullName: users.fullName },
          taskId: tasks.id,
          regionId: tasks.regionId,
          store: {
            id: stores.id,
            name: stores.name,
            chainName: chains.name,
            kind: chains.kind,
          },
          basket: { id: baskets.id, code: baskets.code, name: baskets.name },
          wave: { id: waves.id, isoYear: waves.isoYear, number: waves.number },
        })
        .from(photos)
        .innerJoin(tasks, eq(tasks.id, photos.taskId))
        .innerJoin(waves, eq(waves.id, tasks.waveId))
        .innerJoin(baskets, eq(baskets.id, waves.basketId))
        .innerJoin(stores, eq(stores.id, tasks.storeId))
        .innerJoin(chains, eq(chains.id, stores.chainId))
        .innerJoin(users, eq(users.id, photos.operatorId))
        .where(where)
        .orderBy(desc(photos.createdAt), desc(photos.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(photos)
        .innerJoin(tasks, eq(tasks.id, photos.taskId))
        .innerJoin(waves, eq(waves.id, tasks.waveId))
        .where(where),
    ]);
    return { items, total: total?.value ?? 0 };
  }

  /** Строки (SKU и цены), к которым привязаны фото, — одним запросом. */
  rowsOf(photoIds: readonly string[]) {
    if (photoIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        photoId: rowPhotos.photoId,
        rowId: taskRows.id,
        status: taskRows.status,
        shelfPrice: taskRows.shelfPrice,
        regularPrice: taskRows.regularPrice,
        isPromo: taskRows.isPromo,
        sku: { id: skus.id, code: skus.code, name: skus.name },
      })
      .from(rowPhotos)
      .innerJoin(taskRows, eq(taskRows.id, rowPhotos.rowId))
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .where(inArray(rowPhotos.photoId, [...photoIds]))
      .orderBy(asc(skus.name), asc(taskRows.id));
  }

  private where(filter: PhotoFeedFilter): SQL | undefined {
    return and(
      isNull(photos.fileDeletedAt),
      visibleRegion(filter.visibility),
      equal(tasks.waveId, filter.waveId),
      equal(tasks.storeId, filter.storeId),
      equal(waves.basketId, filter.basketId),
      equal(photos.operatorId, filter.operatorId),
      filter.skuId === undefined
        ? undefined
        : exists(
            this.db
              .select({ rowId: rowPhotos.rowId })
              .from(rowPhotos)
              .innerJoin(taskRows, eq(taskRows.id, rowPhotos.rowId))
              .where(
                and(
                  eq(rowPhotos.photoId, photos.id),
                  eq(taskRows.skuId, filter.skuId),
                ),
              ),
          ),
    );
  }
}
