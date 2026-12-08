import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import { SKU_LIMITS } from '../skus/skus.constants';
import { SkuRowErrorCode } from '../skus/sku-bulk.types';
import type {
  ImportTable,
  MappedColumn,
} from '../imports/columns/import-table';
import { ImportIssueCode } from '../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  type ImportIssueParams,
  importIssue,
} from '../imports/issues/import-issue';
import { SkuImportColumn as C } from './sku-import.columns';
import type { MappedSkuRow } from './sku-row.mapper';

/** Коды zod, которые приходят в отчёте `SkuBulkService` кроме своих кодов модуля. */
const ZodCode = {
  TooBig: 'too_big',
  TooSmall: 'too_small',
  InvalidType: 'invalid_type',
  InvalidValue: 'invalid_value',
  Custom: 'custom',
} as const;

const TEXT_MAX: Partial<Record<string, number>> = {
  [C.Name]: SKU_LIMITS.NAME_MAX_LENGTH,
  [C.Brand]: SKU_LIMITS.BRAND_MAX_LENGTH,
  [C.Spec]: SKU_LIMITS.SPEC_MAX_LENGTH,
  [C.Code]: SKU_LIMITS.CODE_MAX_LENGTH,
};

const NUMBER_MAX: Partial<Record<string, number>> = {
  [C.PackQty]: SKU_LIMITS.PACK_QTY_MAX,
  [C.KmNumber]: SKU_LIMITS.KM_NUMBER_MAX,
};

/** Проверки `refine` схемы строки: код SAP, EAN, пара фасовки. */
const CUSTOM_CODES: Partial<Record<string, ImportIssueCode>> = {
  [C.Code]: ImportIssueCode.InvalidCode,
  [C.Ean]: ImportIssueCode.InvalidEan,
  [C.PackUnit]: ImportIssueCode.PackIncomplete,
};

const BULK_CODES: Partial<Record<string, ImportIssueCode>> = {
  [SkuRowErrorCode.DuplicateInFile]: ImportIssueCode.DuplicateInFile,
  [SkuRowErrorCode.CategoryNotFound]: ImportIssueCode.CategoryNotFound,
  [SkuRowErrorCode.CategoryArchived]: ImportIssueCode.CategoryArchived,
  [SkuRowErrorCode.SkuArchived]: ImportIssueCode.SkuArchived,
  [SkuRowErrorCode.ManualSku]: ImportIssueCode.ManualSku,
};

function zodIssueCode(column: string, code: string): ImportIssueCode {
  const textMax = TEXT_MAX[column];
  switch (code) {
    case ZodCode.TooBig:
      return textMax === undefined
        ? ImportIssueCode.ValueTooLarge
        : ImportIssueCode.ValueTooLong;
    case ZodCode.TooSmall:
      return textMax === undefined
        ? ImportIssueCode.MustBePositive
        : ImportIssueCode.ValueRequired;
    case ZodCode.InvalidType:
      return ImportIssueCode.ValueRequired;
    case ZodCode.Custom:
      return CUSTOM_CODES[column] ?? ImportIssueCode.InvalidValue;
    default:
      return ImportIssueCode.InvalidValue;
  }
}

function paramsFor(
  code: ImportIssueCode,
  column: string,
  row: MappedSkuRow,
  firstRowByCode: ReadonlyMap<string, number>,
): ImportIssueParams {
  const sku = row.values.code ?? '';
  switch (code) {
    case ImportIssueCode.DuplicateInFile:
      return { code: sku, first_row: firstRowByCode.get(sku) ?? null };
    case ImportIssueCode.CategoryNotFound:
    case ImportIssueCode.CategoryArchived:
      return {
        code: row.values.category_sap_code ?? row.values.category_name,
      };
    case ImportIssueCode.SkuArchived:
    case ImportIssueCode.ManualSku:
      return { code: sku };
    case ImportIssueCode.ValueTooLong:
    case ImportIssueCode.InvalidCode:
      return { max: TEXT_MAX[column] ?? null };
    case ImportIssueCode.ValueTooLarge:
      return { max: NUMBER_MAX[column] ?? null };
    default:
      return {};
  }
}

/**
 * Ошибки проверки справочника (`SkuBulkService.validateRows`: схема zod, дубли, категории,
 * архив, ручные SKU) → замечания отчёта. Колонки, где уже есть замечание разбора ячейки, пропускаем.
 */
export function bulkIssues(
  errors: readonly ValidationFieldError[],
  row: MappedSkuRow,
  table: ImportTable<C>,
  firstRowByCode: ReadonlyMap<string, number>,
): ImportIssue[] {
  return errors.flatMap((error) => {
    const column = error.path.length > 0 ? error.path : C.Code;
    if (row.flagged.has(column)) {
      return [];
    }
    const code = BULK_CODES[error.code] ?? zodIssueCode(column, error.code);
    const mapped = new Map<string, MappedColumn<C>>(table.columns).get(column);
    return [
      importIssue(
        code,
        {
          column,
          header: mapped?.header ?? null,
          cell:
            mapped === undefined ? null : `${mapped.letter}${row.rowNumber}`,
        },
        paramsFor(code, column, row, firstRowByCode),
      ),
    ];
  });
}

/** Предупреждение: категории с таким названием нет — она будет создана при применении загрузки. */
export function newCategoryIssues(
  name: string | null,
  row: MappedSkuRow,
  table: ImportTable<C>,
): ImportIssue[] {
  if (name === null) return [];
  const mapped = new Map<string, MappedColumn<C>>(table.columns).get(
    C.CategoryName,
  );
  return [
    importIssue(
      ImportIssueCode.CategoryCreated,
      {
        column: C.CategoryName,
        header: mapped?.header ?? null,
        cell: mapped === undefined ? null : `${mapped.letter}${row.rowNumber}`,
      },
      { name },
    ),
  ];
}

/** Предупреждение: фасовка не распознана в наименовании и не задана в карточке. */
export function packIssues(
  packMissing: boolean,
  row: MappedSkuRow,
  table: ImportTable<C>,
): ImportIssue[] {
  if (!packMissing) return [];
  const mapped = new Map<string, MappedColumn<C>>(table.columns).get(C.Name);
  return [
    importIssue(ImportIssueCode.PackNotRecognized, {
      column: C.Name,
      header: mapped?.header ?? null,
      cell: mapped === undefined ? null : `${mapped.letter}${row.rowNumber}`,
    }),
  ];
}
