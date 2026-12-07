import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import type { PromoInputField } from '../../common/enums';
import { fieldError } from '../../common/errors/field-errors';
import { PROMO_TYPE_LIMITS } from './promo-types.constants';

export interface PromoBundle {
  paidQty: number | null;
  freeQty: number | null;
}

/**
 * Механика N+M (`1+1`, `2+1`): обе величины заданы и в пределах, либо обе пусты.
 * Цена в PI для N+M считается за 1 шт: полка × N / (N + M) (ТЗ §6).
 */
export function validateBundle(bundle: PromoBundle): ValidationFieldError[] {
  const { paidQty, freeQty } = bundle;
  if (paidQty === null && freeQty === null) {
    return [];
  }
  if (paidQty === null || freeQty === null) {
    return [
      fieldError(
        paidQty === null ? 'paid_qty' : 'free_qty',
        'paid_qty и free_qty задаются только вместе',
      ),
    ];
  }
  const errors: ValidationFieldError[] = [];
  const inRange = (value: number) =>
    Number.isInteger(value) &&
    value >= 1 &&
    value <= PROMO_TYPE_LIMITS.BUNDLE_QTY_MAX;
  if (!inRange(paidQty)) {
    errors.push(fieldError('paid_qty', 'Expected an integer from 1 to 99'));
  }
  if (!inRange(freeQty)) {
    errors.push(fieldError('free_qty', 'Expected an integer from 1 to 99'));
  }
  return errors;
}

/** Поля ввода не повторяются. */
export function validateInputFields(
  fields: readonly PromoInputField[],
): ValidationFieldError[] {
  return new Set(fields).size === fields.length
    ? []
    : [fieldError('input_fields', 'Input fields must not repeat')];
}

/** Цена за 1 шт для механики N+M: полка × N / (N + M); без механики — цена полки. */
export function perUnitShelfPrice(
  shelfPrice: number,
  bundle: PromoBundle,
): number {
  if (bundle.paidQty === null || bundle.freeQty === null) {
    return shelfPrice;
  }
  return (shelfPrice * bundle.paidQty) / (bundle.paidQty + bundle.freeQty);
}
