import { withCheckDigit } from "../../../lib/barcode/ean";
import type { ScanAnalog } from "../../contracts/scan";

/**
 * Привязки «штрихкод → SKU корзины» мока сканера (как будто их сделали в прошлых волнах).
 * SKU с индексом 57 в фикстурах строк — «Рис девзира 0,5 кг», у активного маркета он ещё не отмечен.
 */
export const MOCK_ANALOG_SKU_ID = "sku-58";

/** Штрихкод аналога, уже привязанного к `MOCK_ANALOG_SKU_ID`: скан даёт `analog` (макет ScanAnalog). */
export const MOCK_ANALOG_EAN = withCheckDigit("478009876543");

/** Что знает сервер об этом аналоге: из строки прошлой волны, где его сохранили. */
export const MOCK_ANALOG: ScanAnalog = {
  brand: "Devzira Gold",
  description: null,
  pack_qty: 900,
  pack_unit: "g",
};

/** Штрихкод, которого нет ни в корзине, ни среди аналогов: скан даёт `not_found` (макет ScanNotFound). */
export const MOCK_UNKNOWN_EAN = withCheckDigit("478001234567");
