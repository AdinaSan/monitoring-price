import { and, inArray, isNotNull, type SQL, sql } from 'drizzle-orm';
import { RowAvailability, RowStatus } from '../../common/enums';
import { taskRows } from '../../database/schema';

/** Таблица строк сбора или её псевдоним (`aliasedTable`) — для сравнения двух волн. */
type RowsTable = typeof taskRows;

/**
 * Строки с ценой для аналитики (BE-7.03, BE-7.04): «Актуально», «Внесено», «Проверено офисом».
 * «Внимание» (подозрительная цена до проверки офиса), «На доработке» и «Не отмечено» не берём —
 * иначе одна опечатка оператора попадёт в «Самые подорожавшие».
 */
export const PRICED_ROW_STATUSES = [
  RowStatus.Actual,
  RowStatus.Entered,
  RowStatus.OfficeChecked,
] as const;

/** Товар на полке: есть или найден аналог. */
export const PRICED_AVAILABILITY = [
  RowAvailability.InStock,
  RowAvailability.Analog,
] as const;

/**
 * Цена, наблюдённая в маркете, за нашу фасовку, сум: базар с диапазоном — средняя,
 * аналог или другая фасовка — пересчёт на нашу, иначе цена на полке (с акцией, если есть).
 * Правила промо PI (1+1, цена по карте) здесь не применяются: это цена ценника.
 */
export function observedPriceOf(rows: RowsTable = taskRows): SQL<number> {
  return sql<number>`(case when ${rows.isBazaarRange} then ${rows.bazaarAvgPrice} else coalesce(${rows.pricePerOurPack}, ${rows.shelfPrice}) end)`;
}

/** Условие «строка с наблюдённой ценой». */
export function pricedRow(rows: RowsTable = taskRows): SQL | undefined {
  return and(
    inArray(rows.status, [...PRICED_ROW_STATUSES]),
    inArray(rows.availability, [...PRICED_AVAILABILITY]),
    isNotNull(observedPriceOf(rows)),
  );
}

/** Среднее наблюдённой цены группы, сум. */
export function averagePrice(rows: RowsTable = taskRows) {
  return sql<number>`avg(${observedPriceOf(rows)})`.mapWith(Number);
}

/** Медиана наблюдённой цены группы, сум (при чётном числе — среднее двух средних). */
export function medianPrice(rows: RowsTable = taskRows) {
  return sql<number>`percentile_cont(0.5) within group (order by ${observedPriceOf(rows)})`.mapWith(
    Number,
  );
}
