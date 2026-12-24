import type { BasketStore } from './dto/basket-links.dto';
import { BasketStoreOperatorSource } from './baskets.constants';

export interface OperatorName {
  id: string;
  fullName: string;
}

/** Кто соберёт маркет: закреплённый за ним оператор важнее операторов корзины. */
export function collectorsOf(
  pinned: OperatorName | null,
  shared: readonly OperatorName[],
): Pick<BasketStore, 'operators' | 'operator_source'> {
  const operators = pinned === null ? shared : [pinned];
  return {
    operators: operators.map((operator) => ({
      id: operator.id,
      full_name: operator.fullName,
    })),
    operator_source:
      operators.length === 0
        ? null
        : pinned === null
          ? BasketStoreOperatorSource.Basket
          : BasketStoreOperatorSource.Store,
  };
}
