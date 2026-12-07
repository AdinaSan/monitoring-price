import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import {
  type ParsedSkuRow,
  type SkuRowInput,
  SkuRowInputSchema,
} from './dto/sku-row-input.dto';
import { type PreparedSkuRow, SkuRowAction } from './sku-bulk.types';
import type { SkuRow, SkuValues } from './skus.repository';

/** Чистые функции разбора строки загрузки SKU и сравнения с текущей карточкой. */

export function parseSkuRow(input: SkuRowInput, index: number): PreparedSkuRow {
  const result = SkuRowInputSchema.safeParse(input);
  if (result.success) {
    return {
      report: {
        index,
        code: result.data.code,
        action: SkuRowAction.Create,
        errors: [],
      },
      row: result.data,
      categoryId: null,
      existing: null,
    };
  }
  const errors: ValidationFieldError[] = result.error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    code: issue.code,
    message: issue.message,
  }));
  return {
    report: {
      index,
      code: typeof input.code === 'string' ? input.code : '',
      action: SkuRowAction.Invalid,
      errors,
    },
    row: null,
    categoryId: null,
    existing: null,
  };
}

export function actionFor(
  row: ParsedSkuRow,
  categoryId: string | null,
  current: SkuRow | null,
  errors: readonly ValidationFieldError[],
): SkuRowAction {
  if (errors.length > 0) {
    return SkuRowAction.Invalid;
  }
  if (current === null) {
    return SkuRowAction.Create;
  }
  const next = toSkuValues(row, categoryId, current);
  const same =
    next.name === current.name &&
    next.categoryId === current.categoryId &&
    next.brand === current.brand &&
    next.packQty === current.packQty &&
    next.packUnit === current.packUnit &&
    next.spec === current.spec &&
    next.ean === current.ean &&
    next.kmNumber === current.kmNumber;
  return same ? SkuRowAction.Unchanged : SkuRowAction.Update;
}

/** Значения для записи: переданные поля из строки, не переданные — как у текущей карточки. */
export function toSkuValues(
  row: ParsedSkuRow,
  categoryId: string | null,
  current: SkuRow | null,
): SkuValues {
  return {
    name: row.name,
    categoryId: categoryId ?? current?.categoryId ?? null,
    brand: row.brand ?? current?.brand ?? null,
    packQty: row.pack_qty ?? current?.packQty ?? null,
    packUnit: row.pack_unit ?? current?.packUnit ?? null,
    spec: row.spec ?? current?.spec ?? null,
    ean: row.ean ?? current?.ean ?? null,
    kmNumber: row.km_number ?? current?.kmNumber ?? null,
  };
}
