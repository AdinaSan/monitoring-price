import {
  ChainKind,
  MetricFormat,
  RowAvailability,
} from '../../../common/enums';
import { FormulaField } from '../../metrics/formula';
import type { ActiveMetric } from '../../metrics/metrics.service';
import {
  metricSlices,
  SliceDimension,
  withMarketMedian,
} from '../../pi/domain/metric-slices';
import { PiSlice, piItems } from '../../pi/domain/pi-calculation';
import type { PiSourceRow } from '../../pi/domain/pi-source-row';
import { buildPiRows, type PiRow } from '../../pi/domain/pi-rows';
import { detailsOf, type DetailNote } from './details';
import {
  entryKey,
  type ExportCompetitor,
  type ExportData,
  type ExportEntry,
  type ExportMetric,
  type ExportSku,
} from './export-data';
import { TEXTS } from './sheet-texts';

/** Товар корзины без «нашей цены для G» — её выбирает сборщик. */
export type BasketSku = Omit<ExportSku, 'ourPrice'> & {
  basketPrice: number | null;
};

export interface AssembleInput {
  title: string;
  isDraft: boolean;
  includePurchase: boolean;
  skus: readonly BasketSku[];
  sources: readonly PiSourceRow[];
  /** Комментарий оператора и детали промо/аналога по строке сбора (для колонки «Комментарий»). */
  notes: ReadonlyMap<string, string | null>;
  photoUrls: ReadonlyMap<string, readonly string[]>;
  chainNames: ReadonlyMap<string, string>;
  regionNames: ReadonlyMap<string, string>;
  metrics: {
    pi: ActiveMetric;
    median: ActiveMetric;
    min: ActiveMetric;
    max: ActiveMetric;
  };
  /** Метрики уровня «конкурент» для листа «Сводка». */
  summaryMetrics: readonly ActiveMetric[];
  /** Маркет, промо, аналог по строке сбора — для листа «Детали». */
  detailNotes: ReadonlyMap<string, DetailNote>;
}

export const competitorKey = (row: { chainId: string; regionId: string }) =>
  `${row.chainId}|${row.regionId}`;

/** Данные выгрузки из строк сбора тем же путём, что PI в API (BE-5.07): конкурент — сеть в регионе. */
export function assembleExport(input: AssembleInput): ExportData {
  const sourceById = new Map(input.sources.map((row) => [row.rowId, row]));
  const collected = buildPiRows(input.sources);
  const competitors = competitorsOf(collected, input, sourceById);
  const rows = withMarketMedian(
    [...collected, ...missingRows(collected, competitors, input.skus)],
    input.metrics.median.formula,
  );
  const entries = new Map<string, ExportEntry>();
  for (const row of rows) {
    entries.set(entryKey(competitorKey(row), row.skuId), {
      ourPrice: numberOf(row.values[FormulaField.OurPrice]),
      price: numberOf(row.values[FormulaField.CompetitorPrice]),
      regularPrice: numberOf(row.values[FormulaField.RegularPrice]),
      comment: commentOf(row, sourceById.get(row.sourceRowId), input.notes),
      photoUrls: input.photoUrls.get(row.sourceRowId) ?? [],
    });
  }
  const skus = input.skus.map(({ basketPrice, ...sku }) => ({
    ...sku,
    ourPrice: commonOurPrice(rows, sku.skuId) ?? basketPrice,
  }));
  const columnG = new Map(skus.map((sku) => [sku.skuId, sku.ourPrice]));
  for (const competitor of competitors) {
    competitor.matchesColumnG = skus.every((sku) => {
      const entry = entries.get(entryKey(competitor.key, sku.skuId));
      return entry?.price == null || entry.ourPrice === columnG.get(sku.skuId);
    });
  }
  return {
    title: input.title,
    isDraft: input.isDraft,
    includePurchase: input.includePurchase,
    skus,
    competitors,
    entries,
    skuStats: skuStats(rows, input.metrics),
    pi: exportMetric(input.metrics.pi),
    piValues: byCompetitor(input.metrics.pi, rows, true),
    summary: input.summaryMetrics.map((metric) => ({
      metric: exportMetric(metric),
      values: byCompetitor(metric, rows, false),
    })),
    details: detailsOf(input, competitors),
  };
}

function byCompetitor(
  metric: ActiveMetric,
  rows: readonly PiRow[],
  viaPiItems: boolean,
): Map<string, number | null> {
  if (viaPiItems) {
    return new Map(
      piItems(rows, metric.formula)
        .filter((item) => item.slice === PiSlice.ChainRegion)
        .map((item) => [
          `${item.chainId ?? ''}|${item.regionId ?? ''}`,
          item.pi,
        ]),
    );
  }
  return new Map(
    metricSlices(metric.formula, rows, [
      [SliceDimension.Chain, SliceDimension.Region],
    ]).map((slice) => [
      `${slice.chainId ?? ''}|${slice.regionId ?? ''}`,
      slice.value,
    ]),
  );
}

/**
 * Товар корзины, по которому у конкурента нет строки, — «не найден»: покрытие «N из M» считается
 * от всей корзины, как на листе, где у каждого товара своя строка.
 */
function missingRows(
  rows: readonly PiRow[],
  competitors: readonly ExportCompetitor[],
  skus: readonly BasketSku[],
): PiRow[] {
  const present = new Set(
    rows.map((row) => entryKey(competitorKey(row), row.skuId)),
  );
  return competitors.flatMap((competitor) =>
    skus
      .filter((sku) => !present.has(entryKey(competitor.key, sku.skuId)))
      .map((sku) => ({
        chainId: competitor.chainId,
        regionId: competitor.regionId,
        skuId: sku.skuId,
        categoryId: null,
        kmNumber: sku.km,
        sourceRowId: '',
        pendingCheck: false,
        values: {
          [FormulaField.SalesQty]: sku.salesQty,
          [FormulaField.Found]: false,
          [FormulaField.IsBazaar]: competitor.isBazaar,
        },
      })),
  );
}

export function exportMetric(metric: ActiveMetric): ExportMetric {
  return {
    code: metric.metric.code,
    name: metric.metric.name.ru,
    formula: metric.formula,
    decimals: metric.metric.decimals,
    isPercent: metric.metric.format === MetricFormat.Percent,
  };
}

function competitorsOf(
  rows: readonly PiRow[],
  input: AssembleInput,
  sources: ReadonlyMap<string, PiSourceRow>,
): ExportCompetitor[] {
  const regions = new Set(rows.map((row) => row.regionId));
  const byKey = new Map<string, ExportCompetitor>();
  for (const row of rows) {
    const key = competitorKey(row);
    if (byKey.has(key)) continue;
    const chain = input.chainNames.get(row.chainId) ?? row.chainId;
    const region = input.regionNames.get(row.regionId) ?? row.regionId;
    byKey.set(key, {
      key,
      chainId: row.chainId,
      regionId: row.regionId,
      title: regions.size > 1 ? `${chain} · ${region}` : chain,
      isBazaar: sources.get(row.sourceRowId)?.chainKind === ChainKind.Bazaar,
      matchesColumnG: true,
    });
  }
  return [...byKey.values()].sort((a, b) =>
    a.title.localeCompare(b.title, 'ru'),
  );
}

function commentOf(
  row: PiRow,
  source: PiSourceRow | undefined,
  notes: ReadonlyMap<string, string | null>,
): string | null {
  if (row.pendingCheck) return TEXTS.pendingCheck;
  if (source?.availability === RowAvailability.OutOfStock)
    return TEXTS.notFound;
  return notes.get(row.sourceRowId) ?? null;
}

/** Наша цена для колонки G: самая частая цена сравнения у сетей (не базаров) по SKU. */
function commonOurPrice(rows: readonly PiRow[], skuId: string): number | null {
  const counts = new Map<number, number>();
  for (const row of rows) {
    const price = numberOf(row.values[FormulaField.OurPrice]);
    if (row.skuId !== skuId || price === null) continue;
    if (row.values[FormulaField.IsBazaar] === true) continue;
    counts.set(price, (counts.get(price) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  for (const [price, count] of counts) {
    if (count > bestCount) {
      best = price;
      bestCount = count;
    }
  }
  return best;
}

function skuStats(rows: readonly PiRow[], metrics: AssembleInput['metrics']) {
  const bySku = (metric: ActiveMetric) =>
    new Map(
      metricSlices(metric.formula, rows, [[SliceDimension.Sku]]).map(
        (slice) => [slice.skuId ?? '', slice.value],
      ),
    );
  const median = bySku(metrics.median);
  const min = bySku(metrics.min);
  const max = bySku(metrics.max);
  const stats = new Map<
    string,
    { median: number | null; min: number | null; max: number | null }
  >();
  for (const skuId of new Set(rows.map((row) => row.skuId))) {
    stats.set(skuId, {
      median: median.get(skuId) ?? null,
      min: min.get(skuId) ?? null,
      max: max.get(skuId) ?? null,
    });
  }
  return stats;
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}
