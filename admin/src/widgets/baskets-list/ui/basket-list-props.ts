import type { Basket, NextWavePreview } from "@/shared/api";

/** Общие свойства таблицы и карточек корзин: сами корзины и их следующие волны по `basket_id`. */
export interface BasketListProps {
  baskets: readonly Basket[];
  nextWaves: ReadonlyMap<string, NextWavePreview>;
}
