import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  API_DEFAULT_VERSION,
  API_GLOBAL_PREFIX,
} from '../../common/constants/api.constants';
import { Clock, MS_PER_SECOND } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';

export enum PhotoVariant {
  Full = 'full',
  Thumb = 'thumb',
}

/** Путь публичной раздачи файлов фото (подпись в query). */
export const FILES_ROUTE = 'files/photos';
const DEV_SECRET_BYTES = 32;

export interface PhotoUrls {
  url: string;
  thumb_url: string;
}

/**
 * Короткоживущие подписанные ссылки на фото (BE-4.05): HMAC-SHA256 от id, варианта и срока.
 * Без сессии — ссылку можно открыть в `<img>` и в Telegram WebView; срок — `PHOTO_LINK_TTL_SECONDS`.
 * Без `FILE_URL_SECRET` вне production — случайный секрет процесса (ссылки живут до перезапуска).
 */
@Injectable()
export class PhotoLinks {
  private readonly secret: string;

  constructor(
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {
    this.secret =
      config.get('FILE_URL_SECRET') ??
      randomBytes(DEV_SECRET_BYTES).toString('hex');
  }

  private signature(
    photoId: string,
    variant: PhotoVariant,
    expires: number,
  ): string {
    return createHmac('sha256', this.secret)
      .update(`${photoId}:${variant}:${String(expires)}`)
      .digest('base64url');
  }

  url(photoId: string, variant: PhotoVariant): string {
    const ttl = this.config.get('PHOTO_LINK_TTL_SECONDS');
    const expires =
      Math.floor(this.clock.now().getTime() / MS_PER_SECOND) + ttl;
    const sig = this.signature(photoId, variant, expires);
    return `/${API_GLOBAL_PREFIX}/v${API_DEFAULT_VERSION}/${FILES_ROUTE}/${photoId}/${variant}?exp=${String(expires)}&sig=${sig}`;
  }

  urls(photoId: string): PhotoUrls {
    return {
      url: this.url(photoId, PhotoVariant.Full),
      thumb_url: this.url(photoId, PhotoVariant.Thumb),
    };
  }

  /** Подпись верна и срок не истёк. */
  verify(
    photoId: string,
    variant: PhotoVariant,
    expires: number,
    sig: string,
  ): boolean {
    if (expires * MS_PER_SECOND < this.clock.now().getTime()) return false;
    const expected = Buffer.from(this.signature(photoId, variant, expires));
    const given = Buffer.from(sig);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }
}
