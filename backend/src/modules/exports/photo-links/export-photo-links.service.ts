import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { PhotoLinkMode, SystemParameterKey } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { RequestMeta } from '../../../common/http/request-meta';
import { FileStorage } from '../../../common/storage/file-storage';
import { Clock, MS_PER_DAY } from '../../../common/time/clock';
import { AppConfigService } from '../../../config/app-config.service';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  exportPhotoLinkOpens,
  exportPhotoLinks,
  photos,
} from '../../../database/schema';
import { ParametersService } from '../../parameters/parameters.service';

/** Длина случайной части токена, байт (base64url ~43 символа). */
const TOKEN_BYTES = 32;
export const PUBLIC_PHOTOS_ROUTE = 'public/export-photos';
export const ADMIN_PHOTO_FILE_PATH = 'admin/photos';

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * Ссылки на фото в xlsx (BE-5.11, ТЗ §5 и §12): «только для админки» — на файл в API под сессией
 * админки; «временные» — токен (в БД хеш) на срок `export_temporary_link_ttl_days`, открытия
 * пишутся в журнал, ссылки можно отозвать из истории выгрузок.
 */
@Injectable()
export class ExportPhotoLinksService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly parameters: ParametersService,
    private readonly storage: FileStorage,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  /** Адреса фото для выгрузки: photoId → ссылка. */
  async urls(
    jobId: string,
    mode: PhotoLinkMode,
    photoIds: readonly string[],
  ): Promise<Map<string, string>> {
    const base = this.config.get('API_PUBLIC_URL');
    const api = (path: string) => new URL(`/api/v1/${path}`, base).toString();
    if (mode === PhotoLinkMode.AdminOnly) {
      return new Map(
        photoIds.map((id) => [id, api(`${ADMIN_PHOTO_FILE_PATH}/${id}/file`)]),
      );
    }
    const ttlDays = await this.parameters.getInteger(
      SystemParameterKey.ExportTemporaryLinkTtlDays,
    );
    const expiresAt = new Date(
      this.clock.now().getTime() + ttlDays * MS_PER_DAY,
    );
    const tokens = photoIds.map((photoId) => ({
      photoId,
      token: randomBytes(TOKEN_BYTES).toString('base64url'),
    }));
    if (tokens.length > 0) {
      await this.db
        .insert(exportPhotoLinks)
        .values(
          tokens.map(({ photoId, token }) => ({
            exportJobId: jobId,
            photoId,
            tokenHash: hash(token),
            expiresAt,
          })),
        )
        .onConflictDoNothing();
    }
    return new Map(
      tokens.map(({ photoId, token }) => [
        photoId,
        api(`${PUBLIC_PHOTOS_ROUTE}/${token}`),
      ]),
    );
  }

  /** Фото по временной ссылке: 403 — неверная, отозвана или истекла; 410 — файл удалён по сроку. */
  async open(token: string, meta: RequestMeta): Promise<Buffer> {
    const [link] = await this.db
      .select({
        id: exportPhotoLinks.id,
        expiresAt: exportPhotoLinks.expiresAt,
        photo: photos,
      })
      .from(exportPhotoLinks)
      .innerJoin(photos, eq(photos.id, exportPhotoLinks.photoId))
      .where(
        and(
          eq(exportPhotoLinks.tokenHash, hash(token)),
          isNull(exportPhotoLinks.revokedAt),
        ),
      );
    if (link === undefined || link.expiresAt <= this.clock.now()) {
      throw new DomainException(ErrorCode.PHOTO_LINK_INVALID);
    }
    await this.db.insert(exportPhotoLinkOpens).values({
      linkId: link.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      createdAt: this.clock.now(),
    });
    return this.file(link.photo);
  }

  /** Фото целиком для админки (сессия проверяется контроллером). */
  async adminFile(photoId: string): Promise<Buffer> {
    const [photo] = await this.db
      .select()
      .from(photos)
      .where(eq(photos.id, photoId));
    if (photo === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    return this.file(photo);
  }

  private async file(photo: typeof photos.$inferSelect): Promise<Buffer> {
    const data =
      photo.fileDeletedAt === null
        ? await this.storage.get(photo.fileKey)
        : null;
    if (data === null) throw new DomainException(ErrorCode.GONE);
    return data;
  }
}
