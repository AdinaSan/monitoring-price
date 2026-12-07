import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import type { RegionScope } from '../access/region-scope';
import { storeRef } from '../dashboard/dto/dashboard-common.dto';
import { PhotoLinks } from '../photos/photo-links';
import type { PhotoFeedItem, PhotoFeedQuery } from './dto/photo-feed.dto';
import { PhotoFeedRepository } from './photo-feed.repository';

type PhotoRow = Awaited<ReturnType<PhotoFeedRepository['rowsOf']>>[number];

/** Лента фото офиса (BE-5.12): новые первыми, фильтры по волне, региону, маркету, корзине, SKU, оператору. */
@Injectable()
export class PhotoFeedService {
  constructor(
    private readonly repository: PhotoFeedRepository,
    private readonly links: PhotoLinks,
  ) {}

  async feed(
    query: PhotoFeedQuery,
    scope: RegionScope,
  ): Promise<Paginated<PhotoFeedItem>> {
    if (query.region_id !== undefined) scope.assertRegion(query.region_id);
    const { items, total } = await this.repository.page({
      visibility: { scope, regionId: query.region_id },
      waveId: query.wave_id,
      storeId: query.store_id,
      basketId: query.basket_id,
      skuId: query.sku_id,
      operatorId: query.operator_id,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    const rows = groupByPhoto(
      await this.repository.rowsOf(items.map((item) => item.id)),
    );
    return {
      items: items.map((item) => ({
        id: item.id,
        ...this.links.urls(item.id),
        taken_at: item.takenAt?.toISOString() ?? null,
        uploaded_at: item.uploadedAt.toISOString(),
        operator: { id: item.operator.id, full_name: item.operator.fullName },
        task_id: item.taskId,
        region_id: item.regionId,
        store: storeRef(item.store),
        basket: item.basket,
        wave: {
          id: item.wave.id,
          iso_year: item.wave.isoYear,
          number: item.wave.number,
        },
        rows: (rows.get(item.id) ?? []).map((row) => ({
          row_id: row.rowId,
          sku: row.sku,
          status: row.status,
          shelf_price: row.shelfPrice,
          regular_price: row.regularPrice,
          is_promo: row.isPromo,
        })),
      })),
      meta: toPaginationMeta(query, total),
    };
  }
}

function groupByPhoto(rows: readonly PhotoRow[]): Map<string, PhotoRow[]> {
  const result = new Map<string, PhotoRow[]>();
  for (const row of rows) {
    const members = result.get(row.photoId) ?? [];
    members.push(row);
    result.set(row.photoId, members);
  }
  return result;
}
