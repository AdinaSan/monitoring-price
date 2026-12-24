/** SKU в своём списке корзины, не больше. */
export const COMPOSITION_LIST_MAX = 5_000;

/** Коды ошибок полей состава (`details.fields[].message`, ответ 422). */
export enum CompositionFieldError {
  /** Для состава «по набору» не указан набор. */
  SetRequired = 'set_required',
  /** Для состава «по списку» не выбран ни один SKU. */
  SkusRequired = 'skus_required',
  /** Поле не относится к выбранному способу. */
  NotApplicable = 'not_applicable',
}
