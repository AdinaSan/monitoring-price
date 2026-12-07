import { RowAvailability, RowStatus } from '../../../common/enums';
import {
  EMPTY_ROW_EXTRAS,
  type RowState,
} from '../../row-history/row-snapshot';
import type { Pack } from './pack-conversion';
import {
  type PriceRefs,
  type PriceWarningThresholds,
  priceWarnings,
} from './price-warnings';
import {
  type AnalogEntry,
  type BazaarEntry,
  bazaarAverage,
  type PromoEntry,
  rowExtras,
} from './row-extras';

/** Ввод оператора после валидации (`UpdateAppRowRequest`). */
export interface RowEntry {
  availability: RowAvailability;
  shelfPrice?: number | null;
  regularPrice?: number | null;
  /** undefined — без изменений; null или пустая строка — удалить. */
  comment?: string | null;
  analog?: AnalogEntry | null;
  bazaar?: BazaarEntry | null;
  promo?: PromoEntry | null;
}

function nextComment(current: string | null, entry: RowEntry): string | null {
  if (entry.comment === undefined) return current;
  return entry.comment === null || entry.comment.length === 0
    ? null
    : entry.comment;
}

/**
 * Новое состояние строки после ввода (BE-3.05, BE-3.06, BE-4.01–4.03; ТЗ §4, §6, §7):
 * - «Нет в наличии» — цены, аналог, базар, промо и предупреждения сбрасываются, `entered`;
 * - «Есть» / «Аналог» — цены из ввода; у базара цена на полке = средняя диапазона;
 *   промо = цена на полке ниже регулярной или указан тип промо;
 * - предупреждения — к прошлой цене (у аналога — по цене в пересчёте на нашу фасовку);
 *   есть предупреждение → `attention`, иначе `entered`.
 */
export function enteredRowState(
  current: RowState,
  entry: RowEntry,
  refs: PriceRefs,
  thresholds: PriceWarningThresholds,
  ourPack: Pack | null = null,
): RowState {
  const comment = nextComment(current.comment, entry);
  if (entry.availability === RowAvailability.OutOfStock) {
    return {
      ...EMPTY_ROW_EXTRAS,
      status: RowStatus.Entered,
      availability: entry.availability,
      shelfPrice: null,
      regularPrice: null,
      isPromo: false,
      comment,
      warnings: [],
    };
  }
  const shelfPrice = entry.bazaar
    ? bazaarAverage(entry.bazaar)
    : (entry.shelfPrice ?? null);
  const regularPrice = entry.bazaar ? null : (entry.regularPrice ?? null);
  const extras = rowExtras(shelfPrice, entry, ourPack);
  const compared = extras.pricePerOurPack ?? (entry.analog ? null : shelfPrice);
  const warnings =
    compared === null
      ? []
      : priceWarnings(Math.round(compared), refs, thresholds);
  return {
    ...extras,
    status: warnings.length > 0 ? RowStatus.Attention : RowStatus.Entered,
    availability: entry.availability,
    shelfPrice,
    regularPrice,
    isPromo:
      (shelfPrice !== null &&
        regularPrice !== null &&
        shelfPrice < regularPrice) ||
      extras.promoTypeId !== null,
    comment,
    warnings,
  };
}

/** «Актуально»: наличие «Есть», цены = прошлым, без предупреждений и деталей; комментарий сохраняется. */
export function actualRowState(
  current: RowState,
  previous: { shelfPrice: number; regularPrice: number | null },
): RowState {
  return {
    ...EMPTY_ROW_EXTRAS,
    status: RowStatus.Actual,
    availability: RowAvailability.InStock,
    shelfPrice: previous.shelfPrice,
    regularPrice: previous.regularPrice,
    isPromo:
      previous.regularPrice !== null &&
      previous.shelfPrice < previous.regularPrice,
    comment: current.comment,
    warnings: [],
  };
}
