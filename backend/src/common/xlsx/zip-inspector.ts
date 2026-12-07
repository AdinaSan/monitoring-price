import { Unzip, UnzipInflate, type UnzipFile } from 'fflate';
import {
  OLE2_SIGNATURE,
  XLSB_WORKBOOK_ENTRY,
  XLSX_LIMITS,
  XLSX_WORKBOOK_ENTRY,
  ZIP_SIGNATURE,
} from './xlsx.constants';
import {
  RejectedFileFormat,
  XlsxFileError,
  XlsxFileFailure,
} from './xlsx.types';

export interface ArchiveLimits {
  readonly maxUncompressedBytes: number;
  readonly maxEntries: number;
}

const DEFAULT_LIMITS: ArchiveLimits = {
  maxUncompressedBytes: XLSX_LIMITS.MAX_UNCOMPRESSED_BYTES,
  maxEntries: XLSX_LIMITS.MAX_ARCHIVE_ENTRIES,
};

function startsWith(content: Uint8Array, signature: readonly number[]) {
  return signature.every((byte, index) => content[index] === byte);
}

interface ScanState {
  total: number;
  entries: number;
  names: Set<string>;
  failure: XlsxFileFailure | null;
}

/**
 * Проверка файла до разбора: формат по сигнатуре и составу архива и **фактический** объём
 * распаковки (заявленным в архиве размерам не верим — так устроены zip-бомбы). Распаковка
 * потоковая и прерывается, как только сумма превысила предел; данные не накапливаются.
 */
export function inspectXlsxArchive(
  content: Uint8Array,
  limits: ArchiveLimits = DEFAULT_LIMITS,
): void {
  if (content.length === 0) {
    throw new XlsxFileError(XlsxFileFailure.FileEmpty);
  }
  if (startsWith(content, OLE2_SIGNATURE)) {
    throw new XlsxFileError(XlsxFileFailure.UnsupportedFormat, {
      format: RejectedFileFormat.Xls,
    });
  }
  if (!startsWith(content, ZIP_SIGNATURE)) {
    throw new XlsxFileError(XlsxFileFailure.FileCorrupted);
  }
  const state = scan(content, limits);
  if (state.failure === XlsxFileFailure.ArchiveTooLarge) {
    throw new XlsxFileError(XlsxFileFailure.ArchiveTooLarge, {
      max_uncompressed_bytes: limits.maxUncompressedBytes,
      max_entries: limits.maxEntries,
    });
  }
  if (state.names.has(XLSB_WORKBOOK_ENTRY)) {
    throw new XlsxFileError(XlsxFileFailure.UnsupportedFormat, {
      format: RejectedFileFormat.Xlsb,
    });
  }
  if (state.failure !== null || !state.names.has(XLSX_WORKBOOK_ENTRY)) {
    throw new XlsxFileError(XlsxFileFailure.FileCorrupted);
  }
}

function scan(content: Uint8Array, limits: ArchiveLimits): ScanState {
  const state: ScanState = {
    total: 0,
    entries: 0,
    names: new Set(),
    failure: null,
  };
  const onFile = (file: UnzipFile) => {
    state.entries += 1;
    state.names.add(file.name);
    if (state.entries > limits.maxEntries) {
      state.failure = XlsxFileFailure.ArchiveTooLarge;
    }
    if (state.failure !== null) {
      return;
    }
    file.ondata = (error, chunk) => {
      if (error !== null) {
        state.failure ??= XlsxFileFailure.FileCorrupted;
        return;
      }
      state.total += chunk.length;
      if (state.total > limits.maxUncompressedBytes) {
        state.failure = XlsxFileFailure.ArchiveTooLarge;
        file.terminate();
      }
    };
    file.start();
  };
  const unzip = new Unzip(onFile);
  unzip.register(UnzipInflate);
  try {
    unzip.push(content, true);
  } catch {
    state.failure ??= XlsxFileFailure.FileCorrupted;
  }
  return state;
}
