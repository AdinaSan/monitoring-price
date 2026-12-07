import sharp from 'sharp';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';

/** Сторона превью, px. */
export const PHOTO_THUMBNAIL_PX = 400;
/** Качество JPEG основного файла и превью. */
const JPEG_QUALITY = 82;
export const PHOTO_MIME_TYPE = 'image/jpeg';

export interface ProcessedPhoto {
  main: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
}

/**
 * Проверка и нормализация фото (BE-4.04): только изображения (по содержимому, не по имени),
 * поворот по EXIF, большая сторона не больше `maxDimensionPx`, JPEG без метаданных
 * (геометка и модель телефона не хранятся) и превью для списков.
 */
export async function processPhoto(
  input: Buffer,
  maxDimensionPx: number,
): Promise<ProcessedPhoto> {
  try {
    const main = await sharp(input)
      .rotate()
      .resize({
        width: maxDimensionPx,
        height: maxDimensionPx,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer({ resolveWithObject: true });
    const thumbnail = await sharp(main.data)
      .resize({
        width: PHOTO_THUMBNAIL_PX,
        height: PHOTO_THUMBNAIL_PX,
        fit: 'inside',
      })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer();
    return {
      main: main.data,
      thumbnail,
      width: main.info.width,
      height: main.info.height,
    };
  } catch (error: unknown) {
    throw new DomainException(
      ErrorCode.PHOTO_FILE_INVALID,
      { reason: 'not_an_image' },
      { cause: error },
    );
  }
}
