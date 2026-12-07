import { Injectable } from '@nestjs/common';
import type { DbExecutor } from '../../../database/database.types';
import { PhotoLinks } from '../../photos/photo-links';
import { PhotosRepository } from '../../photos/photos.repository';
import type { AppRowPhoto } from '../dto/row-details-view.dto';

/** Фото строк с подписанными ссылками (одна выборка на все строки ответа). */
@Injectable()
export class RowPhotosView {
  constructor(
    private readonly photos: PhotosRepository,
    private readonly links: PhotoLinks,
  ) {}

  async forRows(
    rowIds: readonly string[],
    executor?: DbExecutor,
  ): Promise<Map<string, AppRowPhoto[]>> {
    const byRow = await this.photos.forRows(rowIds, executor);
    const result = new Map<string, AppRowPhoto[]>();
    for (const [rowId, photoIds] of byRow) {
      result.set(
        rowId,
        photoIds.map((id) => ({ id, ...this.links.urls(id) })),
      );
    }
    return result;
  }
}
