import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MarketStatus, SystemParameterKey } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import { FileStorage } from '../../common/storage/file-storage';
import { Clock } from '../../common/time/clock';
import { ParametersService } from '../parameters/parameters.service';
import type { PhotoUploadForm, PhotoView } from './dto/photo.dto';
import { PhotoLinks } from './photo-links';
import { PHOTO_MIME_TYPE, processPhoto } from './photo-processing';
import { type PhotoRecord, PhotosRepository } from './photos.repository';

const PHOTOS_PREFIX = 'photos';
const MONTH_DIGITS = 2;

/**
 * Загрузка фото оператором (BE-4.04): строки одного задания; маркет держу я или держал последним
 * (офлайн-догрузка после истечения блокировки), сбор ещё не утверждён. Повтор с тем же
 * `client_photo_id` возвращает уже загруженное фото и дописывает новые строки.
 */
@Injectable()
export class PhotosService {
  constructor(
    private readonly repository: PhotosRepository,
    private readonly storage: FileStorage,
    private readonly parameters: ParametersService,
    private readonly links: PhotoLinks,
    private readonly clock: Clock,
  ) {}

  async upload(
    operatorId: string,
    file: Buffer,
    form: PhotoUploadForm,
  ): Promise<PhotoView> {
    const rowIds = [...new Set(form.row_ids)];
    const taskId = await this.assertRows(operatorId, rowIds);
    const existing = await this.repository.byClientId(
      operatorId,
      form.client_photo_id,
    );
    if (existing !== undefined) {
      await this.repository.transaction((tx) =>
        this.repository.link(tx, existing.id, rowIds),
      );
      return this.view(existing);
    }
    const maxDimension = await this.parameters.getInteger(
      SystemParameterKey.PhotoMaxDimensionPx,
    );
    const processed = await processPhoto(file, maxDimension);
    const now = this.clock.now();
    const id = randomUUID();
    const folder = `${PHOTOS_PREFIX}/${String(now.getUTCFullYear())}/${String(now.getUTCMonth() + 1).padStart(MONTH_DIGITS, '0')}`;
    const fileKey = `${folder}/${id}.jpg`;
    const thumbnailKey = `${folder}/${id}_thumb.jpg`;
    await this.storage.put(fileKey, processed.main);
    await this.storage.put(thumbnailKey, processed.thumbnail);
    await this.repository.transaction(async (tx) => {
      await this.repository.insert(tx, {
        id,
        taskId,
        operatorId,
        fileKey,
        thumbnailKey,
        mimeType: PHOTO_MIME_TYPE,
        sizeBytes: processed.main.length,
        widthPx: processed.width,
        heightPx: processed.height,
        takenAt: form.taken_at === undefined ? null : new Date(form.taken_at),
        clientPhotoId: form.client_photo_id,
        createdAt: now,
      });
      await this.repository.link(tx, id, rowIds);
    });
    const saved = await this.repository.byId(id);
    if (saved === undefined)
      throw new Error(`Photo ${id} disappeared after insert`);
    return this.view(saved);
  }

  private async assertRows(
    operatorId: string,
    rowIds: readonly string[],
  ): Promise<string> {
    if ((await this.repository.countRows(rowIds)) !== rowIds.length) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const taskIds = await this.repository.taskIdsOfRows(rowIds);
    const [taskId] = taskIds;
    if (taskId === undefined || taskIds.length > 1) {
      throw validationFailed([
        fieldError('row_ids', 'rows must belong to one task'),
      ]);
    }
    const { lock, status } = await this.repository.lastLockHolder(taskId);
    if (lock?.lockedBy !== operatorId || status === MarketStatus.Approved) {
      throw new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
        task_id: taskId,
      });
    }
    return taskId;
  }

  private async view(photo: PhotoRecord): Promise<PhotoView> {
    return {
      id: photo.id,
      client_photo_id: photo.clientPhotoId,
      row_ids: await this.repository.rowIdsOf(photo.id),
      ...this.links.urls(photo.id),
      width: photo.widthPx,
      height: photo.heightPx,
      taken_at: photo.takenAt?.toISOString() ?? null,
    };
  }
}
