import { Injectable, Logger } from '@nestjs/common';
import { SystemParameterKey } from '../../common/enums';
import { FileStorage } from '../../common/storage/file-storage';
import { ParametersService } from '../parameters/parameters.service';
import { PhotoRetentionRepository } from './photo-retention.repository';
import { retentionCutoff } from './retention-cutoff';

/** Сколько фото удаляется за один тик: тик частый, а удаление файлов не должно его тормозить. */
export const PHOTO_RETENTION_BATCH = 200;

export interface PhotoRetentionResult {
  deleted: number;
  failed: number;
}

/**
 * Удаление фото старше `photo_retention_months` (BE-4.10; ТЗ §12, Q-01 — 12 месяцев):
 * файл и превью стираются из хранилища, у записи ставится `file_deleted_at`. Ссылка на такое
 * фото отвечает 410 `GONE`. Пачками по `PHOTO_RETENTION_BATCH`, повторный запуск безопасен.
 */
@Injectable()
export class PhotoRetentionService {
  private readonly logger = new Logger(PhotoRetentionService.name);

  constructor(
    private readonly repository: PhotoRetentionRepository,
    private readonly storage: FileStorage,
    private readonly parameters: ParametersService,
  ) {}

  async purge(now: Date): Promise<PhotoRetentionResult> {
    const months = await this.parameters.getInteger(
      SystemParameterKey.PhotoRetentionMonths,
    );
    const expired = await this.repository.expired(
      retentionCutoff(now, months),
      PHOTO_RETENTION_BATCH,
    );
    const deleted: string[] = [];
    for (const photo of expired) {
      try {
        await this.storage.delete(photo.fileKey);
        if (photo.thumbnailKey !== null) {
          await this.storage.delete(photo.thumbnailKey);
        }
        deleted.push(photo.id);
      } catch (error: unknown) {
        this.logger.error(
          { err: error, photoId: photo.id },
          'photo delete failed',
        );
      }
    }
    await this.repository.markDeleted(deleted, now);
    return { deleted: deleted.length, failed: expired.length - deleted.length };
  }
}
