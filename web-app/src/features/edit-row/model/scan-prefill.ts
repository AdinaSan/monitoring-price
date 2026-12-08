import type { ScanHandoff } from "@/entities/scan";
import type { AppRow } from "@/shared/api/contracts/collection";
import type { RowFormValues } from "./row-form-schema";

const text = (value: number | null) => (value === null ? "" : String(value));

/**
 * Карточка, открытая из сканера (WA-7.02): наличие «Аналог» и поля аналога, которые знает сервер.
 * Цены и промо очищаются — на полке другой товар, его цену оператор вводит заново. Строку, уже
 * сохранённую как аналог, и строку только для чтения не трогаем: там данные оператора или офиса.
 */
export function withScanPrefill(
  values: RowFormValues,
  row: AppRow,
  scan: ScanHandoff | null,
): RowFormValues {
  if (!scan || !row.editable || row.availability === "analog") return values;
  const { analog } = scan;
  return {
    ...values,
    availability: "analog",
    shelfPrice: "",
    regularPrice: "",
    bazaarRange: false,
    bazaarMin: "",
    bazaarMax: "",
    promoTypeId: "",
    promoUntil: "",
    cardPrice: "",
    analogBrand: analog?.brand ?? "",
    analogQty: text(analog?.pack_qty ?? null),
    analogUnit: analog?.pack_unit ?? values.analogUnit,
    analogDescription: analog?.description ?? "",
  };
}

/** Форма заполнена из сканера и отличается от сохранённой строки. */
export function isScanPrefilled(row: AppRow, scan: ScanHandoff | null): boolean {
  return scan !== null && row.editable && row.availability !== "analog";
}
