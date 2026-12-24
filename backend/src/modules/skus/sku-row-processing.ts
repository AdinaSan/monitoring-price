import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import {
  type ParsedSkuRow,
  type SkuRowInput,
  SkuRowInputSchema,
} from './dto/sku-row-input.dto';
import { type PreparedSkuRow, SkuRowAction } from './sku-bulk.types';
import { categoryNameKey } from './sku-categories';
import { isExactMatchMarker } from './sku-rules';
import { sameSkuSets, type SkuSetsChange } from './sku-sets';
import type { NewSku, SkuRow, SkuValues } from './skus.repository';

/** Чистые функции разбора строки загрузки SKU и сравнения с текущей карточкой. */

const NO_SETS: SkuSetsChange = { before: [], after: [] };

export function parseSkuRow(input: SkuRowInput, index: number): PreparedSkuRow {
  const result = SkuRowInputSchema.safeParse(input);
  if (result.success) {
    return {
      report: {
        index,
        code: result.data.code,
        action: SkuRowAction.Create,
        errors: [],
        newCategory: null,
        packMissing: false,
        sets: NO_SETS,
      },
      row: result.data,
      categoryId: null,
      newCategoryName: null,
      categoryNumber: null,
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
      newCategory: null,
      packMissing: false,
      sets: NO_SETS,
    },
    row: null,
    categoryId: null,
    newCategoryName: null,
    categoryNumber: null,
    existing: null,
  };
}

export function actionFor(
  row: ParsedSkuRow,
  categoryId: string | null,
  current: SkuRow | null,
  errors: readonly ValidationFieldError[],
  createsCategory = false,
): SkuRowAction {
  if (errors.length > 0) {
    return SkuRowAction.Invalid;
  }
  if (current === null) {
    return SkuRowAction.Create;
  }
  if (createsCategory) {
    return SkuRowAction.Update;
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
    next.kmNumber === current.kmNumber &&
    sameSkuSets(next.sets, current.sets);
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
    spec: specOf(row.spec, current?.spec ?? null),
    ean: row.ean ?? current?.ean ?? null,
    kmNumber: row.km_number ?? current?.kmNumber ?? null,
    sets: row.sets ?? current?.sets ?? [],
  };
}

/** Что записать: новые и изменённые карточки; категории по названию — из только что созданных. */
export function splitWrites(
  prepared: readonly PreparedSkuRow[],
  createdCategories: ReadonlyMap<string, string>,
): { toCreate: NewSku[]; toUpdate: { id: string; values: SkuValues }[] } {
  const toCreate: NewSku[] = [];
  const toUpdate: { id: string; values: SkuValues }[] = [];
  for (const item of prepared) {
    const { row, report } = item;
    if (row === null) continue;
    const categoryId =
      item.newCategoryName === null
        ? item.categoryId
        : (createdCategories.get(categoryNameKey(item.newCategoryName)) ??
          null);
    if (report.action === SkuRowAction.Create) {
      toCreate.push({
        code: row.code,
        source: row.source,
        ...toSkuValues(row, categoryId, null),
      });
    } else if (report.action === SkuRowAction.Update && item.existing) {
      toUpdate.push({
        id: item.existing.id,
        values: toSkuValues(row, categoryId, item.existing),
      });
    }
  }
  return { toCreate, toUpdate };
}

/** «Что искать»: из файла, если это подсказка; «Товар к товару» (тип совпадения) не пишется и очищается. */
function specOf(
  incoming: string | null | undefined,
  current: string | null,
): string | null {
  if (incoming && !isExactMatchMarker(incoming)) return incoming;
  return isExactMatchMarker(current) ? null : current;
}
