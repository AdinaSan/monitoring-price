import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { ApiErrorResponse } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { XLSX_LIMITS } from '../../../common/xlsx/xlsx.constants';
import { XlsxFileFailure } from '../../../common/xlsx/xlsx.types';
import { IMPORT_FILE_FIELD } from '../imports.constants';
import { IMPORT_DOCS } from '../imports.docs';
import {
  FILE_TOO_LARGE_REASON,
  XlsxUploadInterceptor,
} from './xlsx-upload.interceptor';

const MULTIPART = 'multipart/form-data';

export interface ApiXlsxUploadOptions {
  /** Пример `details` для 422 `IMPORT_FILE_INVALID` (нет колонок этого шаблона). */
  readonly missingColumnsExample: {
    readonly missing: readonly string[];
    readonly expected_headers: readonly string[];
  };
}

/** Тело multipart только с файлом (без полей формы). */
export function ApiXlsxFileBody(description: string) {
  return ApiBody({
    description,
    required: true,
    schema: {
      type: 'object',
      required: [IMPORT_FILE_FIELD],
      properties: {
        [IMPORT_FILE_FIELD]: {
          type: 'string',
          format: 'binary',
          description: IMPORT_DOCS.file,
        },
      },
    },
  });
}

/**
 * Приём xlsx через multipart: перехватчик multer с пределом размера, тип тела и ошибки
 * 413 `PAYLOAD_TOO_LARGE` и 422 `IMPORT_FILE_INVALID`. Тело описывает `ApiXlsxFileBody`
 * или схема формы с полем файла (`xlsxUploadForm`) в `@Body({ schema })`.
 */
export function ApiXlsxUpload(options: ApiXlsxUploadOptions) {
  return applyDecorators(
    UseInterceptors(XlsxUploadInterceptor),
    ApiConsumes(MULTIPART),
    ApiErrorResponse(ErrorCode.PAYLOAD_TOO_LARGE, {
      description: `Файл больше ${XLSX_LIMITS.MAX_FILE_BYTES} байт: \`details = { reason: "${FILE_TOO_LARGE_REASON}", max_bytes }\`.`,
      details: {
        reason: FILE_TOO_LARGE_REASON,
        max_bytes: XLSX_LIMITS.MAX_FILE_BYTES,
      },
    }),
    ApiErrorResponse(ErrorCode.IMPORT_FILE_INVALID, {
      description: IMPORT_DOCS.fileReasons,
      details: {
        reason: XlsxFileFailure.MissingColumns,
        missing: [...options.missingColumnsExample.missing],
        expected_headers: [...options.missingColumnsExample.expected_headers],
      },
    }),
  );
}
