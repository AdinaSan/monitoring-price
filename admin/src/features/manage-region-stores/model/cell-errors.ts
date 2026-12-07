import { isApiError } from "@pm/api-client";
import { validationDetailsSchema } from "@/shared/api";

/**
 * Заголовки колонок файла региона: так они названы в xlsx-шаблоне (формат файла, а не интерфейс),
 * поэтому не переводятся. Ключ — имя колонки в пути ошибки `rows.<строка>.<колонка>`.
 */
export const REGION_FILE_HEADERS = {
  sap_code: "Сап код",
  our_price: "Розн цена Korzinka",
  our_regular_price: "Цена без промо Korzinka",
} as const;
export type RegionFileColumn = keyof typeof REGION_FILE_HEADERS;

export function isRegionFileColumn(value: string): value is RegionFileColumn {
  return Object.keys(REGION_FILE_HEADERS).some((item) => item === value);
}

/** Ошибка в ячейке файла: строка и колонка из пути `rows.<строка>.<колонка>`. */
export interface CellError {
  row: number;
  column: string;
}

const CELL_PATH = /^rows\.(\d+)\.(.+)$/;

/** Ошибки по ячейкам из 422 `VALIDATION_FAILED`; прочие ошибки и пути — пустой список. */
export function cellErrors(error: unknown): CellError[] {
  if (!isApiError(error) || error.code !== "VALIDATION_FAILED") return [];
  const details = validationDetailsSchema.safeParse(error.details);
  if (!details.success) return [];
  return details.data.fields.flatMap((field) => {
    const match = CELL_PATH.exec(field.path);
    const row = match?.[1];
    const column = match?.[2];
    return row !== undefined && column !== undefined ? [{ row: Number(row), column }] : [];
  });
}
