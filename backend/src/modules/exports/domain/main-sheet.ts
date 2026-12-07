import {
  formula,
  num,
  text,
  type WorkbookCell,
  type WorkbookSheet,
  columnLetter,
} from '../xlsx/workbook';
import { entryKey, type ExportData, type ExportSku } from './export-data';
import {
  BLOCK,
  blockRefs,
  blockStart,
  liveFormula,
  MAIN_COLUMNS,
} from './sheet-refs';
import {
  BLOCK_HEADERS,
  FORMATS,
  MAIN_HEADERS,
  MAIN_SHEET,
  STATS_HEADERS,
  TEXTS,
} from './sheet-texts';

/** Первая строка данных (как в шаблоне: 1–2 — заголовок, 3 — PI). */
export const FIRST_DATA_ROW = 4;
const LABEL_COLUMN = 2;
const WIDE = 40;
const NORMAL = 14;

/**
 * Основной лист по шаблону `upd.xlsx` (Q-24): товары, блок из 6 колонок на конкурента, медиана,
 * мин. и макс. цена; в строке 3 — PI по формуле метрики `pi` живой формулой Excel. Если у конкурента
 * своя наша цена (парный магазин) или формула читает поля, которых нет на листе, — число из системы.
 */
export function buildMainSheet(data: ExportData): WorkbookSheet {
  const lastRow = FIRST_DATA_ROW + Math.max(data.skus.length, 1) - 1;
  const statsStart = blockStart(data.competitors.length);
  const width = statsStart + STATS_HEADERS.length + 1;
  const empty = (): WorkbookCell[] => Array.from({ length: width }, () => null);

  const top = empty();
  const sub = empty();
  MAIN_HEADERS.forEach((header, index) => {
    top[index] = text(header, true);
  });
  data.competitors.forEach((competitor, index) => {
    const start = blockStart(index);
    top[start] = {
      kind: 'text',
      value: competitor.title,
      bold: true,
      span: BLOCK.width,
    };
    BLOCK_HEADERS.forEach((header, offset) => {
      sub[start + offset] = text(header, true);
    });
  });
  STATS_HEADERS.forEach((header, offset) => {
    top[statsStart + offset] = text(header, true);
  });
  top[statsStart + STATS_HEADERS.length] = text(TEXTS.dataNote);

  const piRow = empty();
  piRow[0] = data.isDraft ? text(TEXTS.draft, true) : null;
  piRow[LABEL_COLUMN] = text(TEXTS.piRow, true);
  data.competitors.forEach((competitor, index) => {
    const target = blockRefs(
      index,
      { first: FIRST_DATA_ROW, last: lastRow },
      competitor,
    );
    const sameOurPrice = data.skus.every((sku) => {
      const entry = data.entries.get(entryKey(competitor.key, sku.skuId));
      return entry?.price == null || entry.ourPrice === sku.ourPrice;
    });
    const live = sameOurPrice ? liveFormula(data.pi.formula, target) : null;
    piRow[blockStart(index) + BLOCK.pi] =
      live === null
        ? num(data.piValues.get(competitor.key) ?? null, FORMATS.pi)
        : formula(live, true, FORMATS.pi);
  });

  const rows = data.skus.map((sku, offset) =>
    skuRow(data, sku, FIRST_DATA_ROW + offset, width),
  );
  return {
    name: MAIN_SHEET,
    rows: [top, sub, piRow, ...rows],
    frozenRows: 2,
    columnWidths: Array.from({ length: width }, (_, index) =>
      index === LABEL_COLUMN ? WIDE : NORMAL,
    ),
  };
}

function skuRow(
  data: ExportData,
  sku: ExportSku,
  row: number,
  width: number,
): WorkbookCell[] {
  const cells: WorkbookCell[] = Array.from({ length: width }, () => null);
  const at = (column: number) => `${columnLetter(column)}${String(row)}`;
  cells[0] = num(sku.km);
  cells[1] = text(sku.code);
  cells[2] = text(sku.name);
  cells[3] = sku.brand === null ? null : text(sku.brand);
  cells[4] = sku.category === null ? null : text(sku.category);
  cells[5] = sku.spec === null ? null : text(sku.spec);
  cells[MAIN_COLUMNS.ourPrice] = num(sku.ourPrice, FORMATS.price);
  cells[MAIN_COLUMNS.ourRegularPrice] = num(sku.ourRegularPrice, FORMATS.price);
  cells[8] = sku.promoUntil === null ? null : text(sku.promoUntil);
  cells[MAIN_COLUMNS.salesQty] = num(sku.salesQty, FORMATS.number);
  cells[MAIN_COLUMNS.purchasePrice] = data.includePurchase
    ? num(sku.purchasePrice, FORMATS.price)
    : null;
  const ourTurnover = at(MAIN_COLUMNS.ourTurnover);
  cells[MAIN_COLUMNS.ourTurnover] = formula(
    `${at(MAIN_COLUMNS.ourPrice)}*${at(MAIN_COLUMNS.salesQty)}`,
    false,
    FORMATS.price,
  );
  data.competitors.forEach((competitor, index) => {
    const start = blockStart(index);
    const entry = data.entries.get(entryKey(competitor.key, sku.skuId));
    if (entry === undefined) return;
    cells[start + BLOCK.price] = num(entry.price, FORMATS.price);
    cells[start + BLOCK.regularPrice] = num(entry.regularPrice, FORMATS.price);
    cells[start + BLOCK.comment] =
      entry.comment === null ? null : text(entry.comment);
    cells[start + BLOCK.photo] =
      entry.photoUrls.length === 0 ? null : text(entry.photoUrls.join(' '));
    if (entry.price !== null) {
      const turnover = at(start + BLOCK.turnover);
      cells[start + BLOCK.turnover] = formula(
        `${at(start + BLOCK.price)}*${at(MAIN_COLUMNS.salesQty)}`,
        false,
        FORMATS.price,
      );
      cells[start + BLOCK.pi] = formula(
        `IF(${turnover}>0,${ourTurnover}/${turnover},"")`,
        false,
        FORMATS.pi,
      );
    }
  });
  const stats = data.skuStats.get(sku.skuId);
  const statsStart = blockStart(data.competitors.length);
  cells[statsStart] = num(stats?.median ?? null, FORMATS.price);
  cells[statsStart + 1] = num(stats?.min ?? null, FORMATS.price);
  cells[statsStart + 2] = num(stats?.max ?? null, FORMATS.price);
  return cells;
}
