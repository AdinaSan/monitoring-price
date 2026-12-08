import { BASKET_ITEM_LIMITS } from '../basket-versions/basket-versions.constants';
import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn,
} from '../basket-versions/import/basket-import.columns';
import type { ImportColumn } from '../imports/columns/import-column';

/**
 * Колонки листа прошлой волны — те же, что в файле корзины (шаблон upd.xlsx): «Сап код»,
 * «Наименование SKU», «Розн цена Korzinka», «Объём продаж (посл 10дн)». Блоки конкурентов
 * находятся отдельно: название сети в строке заголовка, «Розн цена» — строкой ниже.
 */
export const HISTORY_COLUMNS: readonly ImportColumn<BasketImportColumn>[] =
  BASKET_IMPORT_COLUMNS.filter((column) =>
    [
      BasketImportColumn.SapCode,
      BasketImportColumn.Name,
      BasketImportColumn.OurPrice,
      BasketImportColumn.SalesVolume,
    ].includes(column.key),
  );

/** Подзаголовок колонки цены в блоке конкурента (строка под названием сети). */
export const COMPETITOR_PRICE_HEADER = 'Розн цена';

/** Ключ «колонки» цены конкурента в замечаниях отчёта. */
export const COMPETITOR_PRICE_KEY = 'competitor_price';

/** Цены прошлой волны: сум, до 2 знаков (цена аналога в пересчёте на нашу фасовку бывает дробной). */
export const HISTORY_PRICE_RULE = {
  sign: 'positive',
  scale: 2,
  max: BASKET_ITEM_LIMITS.PRICE_MAX,
} as const;

/** Объём продаж — как в файле корзины. */
export const HISTORY_SALES_RULE = {
  sign: 'non_negative',
  scale: BASKET_ITEM_LIMITS.SALES_VOLUME_SCALE,
  max: BASKET_ITEM_LIMITS.SALES_VOLUME_MAX,
} as const;

/** Причины 409 `CONFLICT` при загрузке прошлой волны (`details.reason`). */
export enum HistoryConflict {
  /** Прошлая волна этой корзины, региона и недели уже загружена — удалите её и загрузите заново. */
  HistoryWaveExists = 'history_wave_exists',
  /** На этой неделе у корзины есть собранная волна — данные сбора главнее. */
  CollectedWaveExists = 'collected_wave_exists',
}
