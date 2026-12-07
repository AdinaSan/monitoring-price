import { z } from 'zod';
import { IMPORT_FILE_FIELD } from '../imports.constants';
import { IMPORT_DOCS } from '../imports.docs';

/**
 * Схема формы multipart с файлом: текстовые поля валидируются zod (`@Body({ schema })`),
 * а поле `file` только описано для OpenAPI (сам файл забирает multer, в теле его нет).
 */
export function xlsxUploadForm<S extends z.ZodRawShape>(shape: S) {
  return z
    .object({
      [IMPORT_FILE_FIELD]: z.unknown().optional().meta({
        type: 'string',
        format: 'binary',
        description: IMPORT_DOCS.file,
      }),
      ...shape,
    })
    .meta({ required: [IMPORT_FILE_FIELD] });
}
