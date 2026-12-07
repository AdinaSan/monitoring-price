import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Observable } from 'rxjs';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { XLSX_LIMITS } from '../../../common/xlsx/xlsx.constants';
import { IMPORT_FILE_FIELD, IMPORT_FORM_LIMITS } from '../imports.constants';

/** Причина в `details` ошибки 413 для слишком большого файла. */
export const FILE_TOO_LARGE_REASON = 'file_too_large';

/** Имена файлов в заголовках multipart — в UTF-8 (кириллица в названиях). */
const FILE_NAME_CHARSET = 'utf8';

const MulterXlsxInterceptor = FileInterceptor(IMPORT_FILE_FIELD, {
  limits: {
    fileSize: XLSX_LIMITS.MAX_FILE_BYTES,
    files: 1,
    fields: IMPORT_FORM_LIMITS.fields,
    fieldSize: IMPORT_FORM_LIMITS.fieldSizeBytes,
  },
  defParamCharset: FILE_NAME_CHARSET,
});

/**
 * Приём xlsx в память (multer): один файл в поле `file`, до `XLSX_LIMITS.MAX_FILE_BYTES`.
 * Больше — 413 `PAYLOAD_TOO_LARGE` с `details = { reason: 'file_too_large', max_bytes }`;
 * multer прерывает приём, не дочитывая файл.
 */
@Injectable()
export class XlsxUploadInterceptor extends MulterXlsxInterceptor {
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
            max_bytes: XLSX_LIMITS.MAX_FILE_BYTES,
          },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
