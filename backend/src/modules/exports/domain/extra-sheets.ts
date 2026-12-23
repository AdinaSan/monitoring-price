import {
  formula,
  num,
  text,
  type WorkbookCell,
  type WorkbookSheet,
} from '../xlsx/workbook';
import type { ExportData, ExportMetric } from './export-data';
import { FIRST_DATA_ROW } from './main-sheet';
import { blockRefs, liveFormula } from './sheet-refs';
import {
  DETAILS_HEADERS,
  DETAILS_SHEET,
  FORMATS,
  MAIN_SHEET,
  SUMMARY_HEADER_COMPETITOR,
  SUMMARY_SHEET,
} from './sheet-texts';

const DETAILS_WIDTH = 16;
const SUMMARY_FIRST_WIDTH = 32;
const SUMMARY_WIDTH = 18;
const DECIMAL_ZEROS = '0';

/** «Детали» (Q-24): каждая строка сбора с аналогом, промо, базаром и отклонением от нашей цены. */
export function buildDetailsSheet(data: ExportData): WorkbookSheet {
  const header = DETAILS_HEADERS.map((title) => text(title, true));
  const rows = data.details.map((detail): WorkbookCell[] => [
    text(detail.competitor),
    text(detail.store),
    text(detail.skuCode),
    text(detail.skuName),
    text(detail.availability),
    num(detail.shelfPrice, FORMATS.price),
    num(detail.regularPrice, FORMATS.price),
    num(detail.cardPrice, FORMATS.price),
    detail.promo === null ? null : text(detail.promo),
    detail.promoUntil === null ? null : text(detail.promoUntil),
    detail.analog === null ? null : text(detail.analog),
    num(detail.pricePerOurPack, FORMATS.price),
    detail.bazaarRange === null ? null : text(detail.bazaarRange),
    num(detail.comparisonPrice, FORMATS.price),
    num(detail.ourPrice, FORMATS.price),
    num(detail.deviation, FORMATS.percent),
    detail.comment === null ? null : text(detail.comment),
    text(detail.status),
  ]);
  return {
    name: DETAILS_SHEET,
    rows: [header, ...rows],
    frozenRows: 1,
    columnWidths: DETAILS_HEADERS.map(() => DETAILS_WIDTH),
  };
}

function formatOf(metric: ExportMetric): string {
  if (metric.isPercent) return FORMATS.percent;
  return metric.decimals > 0
    ? `0.${DECIMAL_ZEROS.repeat(metric.decimals)}`
    : FORMATS.price;
}

/**
 * «Сводка» (Q-24, Q-48): по конкуренту — PI и все метрики уровня «конкурент» из справочника:
 * живой формулой по «Лист1», если её можно там посчитать, иначе числом из системы.
 */
export function buildSummarySheet(data: ExportData): WorkbookSheet {
  const metrics = [{ metric: data.pi, values: data.piValues }, ...data.summary];
  const lastRow = FIRST_DATA_ROW + Math.max(data.skus.length, 1) - 1;
  const header = [
    text(SUMMARY_HEADER_COMPETITOR, true),
    ...metrics.map(({ metric }) => text(metric.name, true)),
  ];
  const rows = data.competitors.map((competitor, index): WorkbookCell[] => {
    const target = blockRefs(
      index,
      { first: FIRST_DATA_ROW, last: lastRow },
      { isBazaar: competitor.isBazaar, sheet: MAIN_SHEET },
    );
    return [
      text(competitor.title),
      ...metrics.map(({ metric, values }) => {
        const live = competitor.matchesColumnG
          ? liveFormula(metric.formula, target)
          : null;
        return live === null
          ? num(values.get(competitor.key) ?? null, formatOf(metric))
          : formula(live, true, formatOf(metric));
      }),
    ];
  });
  return {
    name: SUMMARY_SHEET,
    rows: [header, ...rows],
    frozenRows: 1,
    columnWidths: [SUMMARY_FIRST_WIDTH, ...metrics.map(() => SUMMARY_WIDTH)],
  };
}
