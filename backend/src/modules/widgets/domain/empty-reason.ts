import { WidgetEmptyReason } from '../widget.enums';

/**
 * Причина пустоты там, где цены ни при чём (визиты, задания, строки операторов):
 * нет сборов под фильтры или то, что передано в `otherwise`.
 */
export function emptyUnless(
  hasData: boolean,
  waves: readonly unknown[],
  otherwise: WidgetEmptyReason,
): WidgetEmptyReason | null {
  if (hasData) return null;
  return waves.length === 0 ? WidgetEmptyReason.NoCollections : otherwise;
}

export interface ChangesSummary {
  /** Сборов под фильтры. */
  collections: number;
  /** Из них с ценами. */
  priced: number;
  /** Корзин, у которых нашёлся более ранний сбор с ценами. */
  comparable: number;
  /** SKU с ценой в одном маркете в обоих сборах. */
  changes: number;
  byCategory: boolean;
}

/** Причина пустоты виджетов сравнения («Самые подорожавшие», «Цены по категориям»). */
export function changesEmptyReason(
  summary: ChangesSummary,
): WidgetEmptyReason | null {
  if (summary.collections === 0) return WidgetEmptyReason.NoCollections;
  if (summary.priced === 0) return WidgetEmptyReason.NoPrices;
  if (summary.comparable === 0) return WidgetEmptyReason.NoEarlierCollection;
  if (summary.changes > 0) return null;
  return summary.byCategory
    ? WidgetEmptyReason.NoSelectionData
    : WidgetEmptyReason.NoCommonPrices;
}
