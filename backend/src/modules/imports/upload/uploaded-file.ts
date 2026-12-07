import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  LEGACY_EXCEL_EXTENSIONS,
  XLSX_EXTENSION,
} from '../../../common/xlsx/xlsx.constants';
import {
  RejectedFileFormat,
  XlsxFileError,
  XlsxFileFailure,
} from '../../../common/xlsx/xlsx.types';

/** Файл из multipart (поля, которые даёт multer при хранении в памяти). */
export interface UploadedXlsxFile {
  readonly originalname: string;
  readonly mimetype: string;
  readonly size: number;
  readonly buffer: Buffer;
}

const FORMAT_BY_EXTENSION: ReadonlyArray<
  readonly [string, RejectedFileFormat]
> = [
  [LEGACY_EXCEL_EXTENSIONS.xls, RejectedFileFormat.Xls],
  [LEGACY_EXCEL_EXTENSIONS.xlsb, RejectedFileFormat.Xlsb],
  [LEGACY_EXCEL_EXTENSIONS.xlsm, RejectedFileFormat.Xlsm],
];

/** 422 `IMPORT_FILE_INVALID` с причиной и параметрами в `details`. */
export function importFileInvalid(error: XlsxFileError): DomainException {
  return new DomainException(
    ErrorCode.IMPORT_FILE_INVALID,
    { reason: error.reason, ...error.params },
    { cause: error },
  );
}

/**
 * Файл есть и назван `.xlsx`. Содержимое (сигнатура, архив, листы) проверяет `XlsxReader`.
 * .xls, .xlsb, .xlsm и прочее — `unsupported_format` с `details.format`.
 */
export function requireXlsxUpload(
  file: UploadedXlsxFile | undefined,
): UploadedXlsxFile {
  if (file === undefined) {
    throw importFileInvalid(new XlsxFileError(XlsxFileFailure.FileMissing));
  }
  const name = file.originalname.toLowerCase();
  if (!name.endsWith(XLSX_EXTENSION)) {
    const format =
      FORMAT_BY_EXTENSION.find(([extension]) =>
        name.endsWith(extension),
      )?.[1] ?? RejectedFileFormat.Unknown;
    throw importFileInvalid(
      new XlsxFileError(XlsxFileFailure.UnsupportedFormat, { format }),
    );
  }
  return file;
}
