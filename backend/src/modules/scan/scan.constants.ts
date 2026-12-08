/** Коды `details.fields[].code` у 422 `VALIDATION_FAILED` сканера (контракт `web-app/docs/scan-contract.md`). */
export enum ScanFieldError {
  /** `ean`: не 8/13 цифр или неверная контрольная цифра GS1. */
  EanInvalid = 'ean_invalid',
  /** `row_id`: строки нет в этом задании. */
  RowNotInTask = 'row_not_in_task',
  /** `ean`: код — штрихкод SKU самой корзины, аналогом его не привязать. */
  EanInBasket = 'ean_in_basket',
}

/** Итог поиска штрихкода в задании. */
export enum ScanResultKind {
  InBasket = 'in_basket',
  Analog = 'analog',
  NotFound = 'not_found',
}

export const SCAN_FIELD_PATH = {
  ean: 'ean',
  rowId: 'row_id',
} as const;

/** Максимальная длина `{ean}` в пути, символов: длиннее заведомо неверный код (отсекаем до разбора). */
export const SCAN_EAN_PARAM_MAX_LENGTH = 64;
