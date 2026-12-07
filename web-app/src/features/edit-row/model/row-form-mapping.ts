import {
  DEFAULT_PACK_UNIT,
  type AnalogDraft,
  type PromoDraft,
  type RowDraft,
} from "@/entities/sku";
import type { AppRow } from "@/shared/api/contracts/collection";
import { toAmount } from "./price-input";
import { toQuantity } from "./quantity-input";
import type { RowFormValues } from "./row-form-schema";

const text = (value: number | null | undefined) => (value == null ? "" : String(value));

/** Значения формы из строки сервера; на базаре без сохранённой цены диапазон включён сразу. */
export function rowToFormValues(row: AppRow, isBazaar: boolean): RowFormValues {
  const unmarked = row.availability === null;
  return {
    availability: row.availability ?? "unset",
    shelfPrice: row.bazaar ? "" : text(row.shelf_price),
    regularPrice: text(row.regular_price),
    comment: row.comment ?? "",
    analogBrand: row.analog?.brand ?? "",
    analogQty: text(row.analog?.pack_qty),
    // По умолчанию единица аналога — как у нашей фасовки (чаще всего совпадает).
    analogUnit: row.analog?.pack_unit ?? row.sku.pack?.unit ?? DEFAULT_PACK_UNIT,
    analogDescription: row.analog?.description ?? "",
    bazaarRange: isBazaar && (row.bazaar !== null || unmarked),
    bazaarMin: text(row.bazaar?.min_price),
    bazaarMax: text(row.bazaar?.max_price),
    promoTypeId: row.promo?.type_id ?? "",
    promoUntil: row.promo?.until ?? "",
    cardPrice: text(row.promo?.card_price),
  };
}

function analogOf(values: RowFormValues): AnalogDraft | null {
  const packQty = toQuantity(values.analogQty);
  if (values.availability !== "analog" || packQty === null || values.analogUnit === "") return null;
  const description = values.analogDescription.trim();
  return {
    brand: values.analogBrand.trim(),
    packQty,
    packUnit: values.analogUnit,
    description: description === "" ? null : description,
  };
}

function promoOf(values: RowFormValues): PromoDraft | null {
  const typeId = values.promoTypeId === "" ? null : values.promoTypeId;
  const until = values.promoUntil === "" ? null : values.promoUntil;
  const cardPrice = toAmount(values.cardPrice);
  return typeId === null && until === null && cardPrice === null
    ? null
    : { typeId, until, cardPrice };
}

/** Черновик для сохранения; `null`, пока наличие не выбрано. */
export function formToDraft(values: RowFormValues): RowDraft | null {
  if (values.availability === "unset") return null;
  const comment = values.comment.trim();
  const min = toAmount(values.bazaarMin);
  const max = toAmount(values.bazaarMax);
  const bazaar =
    values.availability === "in" && values.bazaarRange && min !== null && max !== null
      ? { min, max }
      : null;
  return {
    availability: values.availability,
    shelfPrice: bazaar ? null : toAmount(values.shelfPrice),
    regularPrice: bazaar ? null : toAmount(values.regularPrice),
    comment: comment === "" ? null : comment,
    analog: analogOf(values),
    bazaar,
    promo: values.availability === "oos" || bazaar ? null : promoOf(values),
  };
}

/** Отпечаток черновика: по нему понимаем, что с прошлого сохранения ничего не изменилось. */
export function draftSignature(draft: RowDraft | null): string {
  return JSON.stringify(draft);
}

/** Черновик из строки сервера (то, что уже сохранено). */
export function rowToDraft(row: AppRow, isBazaar: boolean): RowDraft | null {
  return formToDraft(rowToFormValues(row, isBazaar));
}
