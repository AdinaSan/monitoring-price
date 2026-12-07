import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Observable } from 'rxjs';
import { ENV_DEFAULTS } from '../../config/env.constants';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';

export const PHOTO_FILE_FIELD = 'file';
const FILE_TOO_LARGE_REASON = 'file_too_large';
/** Полей формы кроме файла: client_photo_id, row_ids, taken_at. */
const PHOTO_FORM_FIELDS = 3;

const MulterPhotoInterceptor = FileInterceptor(PHOTO_FILE_FIELD, {
  limits: {
    fileSize: ENV_DEFAULTS.PHOTO_MAX_UPLOAD_BYTES,
    files: 1,
    fields: PHOTO_FORM_FIELDS,
  },
});

/** Фото в память (multer): одно поле `file`; больше предела — 413 `PAYLOAD_TOO_LARGE`. */
@Injectable()
export class PhotoUploadInterceptor extends MulterPhotoInterceptor {
  override async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    try {
      return await super.intercept(context, next);
    } catch (error: unknown) {
      if (error instanceof PayloadTooLargeException) {
        throw new DomainException(
          ErrorCode.PAYLOAD_TOO_LARGE,
          {
            reason: FILE_TOO_LARGE_REASON,
            max_bytes: ENV_DEFAULTS.PHOTO_MAX_UPLOAD_BYTES,
          },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
