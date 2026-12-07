import { ChainKind, RowAvailability } from '../../../common/enums';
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
import {
  entryKey,
  type ExportCompetitor,
  type ExportData,
  type ExportEntry,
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
}

const competitorKey = (row: Pick<PiRow, 'chainId' | 'regionId'>) =>
  `${row.chainId}|${row.regionId}`;

/** Данные выгрузки из строк сбора тем же путём, что PI в API (BE-5.07): конкурент — сеть в регионе. */
export function assembleExport(input: AssembleInput): ExportData {
  const sourceById = new Map(input.sources.map((row) => [row.rowId, row]));
  const rows = withMarketMedian(
    buildPiRows(input.sources),
    input.metrics.median.formula,
  );
  const competitors = competitorsOf(rows, input, sourceById);
  const entries = new Map<string, ExportEntry>();
  for (const row of rows) {
    const source = sourceById.get(row.sourceRowId);
    entries.set(entryKey(competitorKey(row), row.skuId), {
      ourPrice: numberOf(row.values[FormulaField.OurPrice]),
      price: numberOf(row.values[FormulaField.CompetitorPrice]),
      regularPrice: numberOf(row.values[FormulaField.RegularPrice]),
      comment: commentOf(row, source, input.notes),
      photoUrls: input.photoUrls.get(row.sourceRowId) ?? [],
    });
  }
  const piValues = new Map(
    piItems(rows, input.metrics.pi.formula)
      .filter((item) => item.slice === PiSlice.ChainRegion)
      .map((item) => [`${item.chainId ?? ''}|${item.regionId ?? ''}`, item.pi]),
  );
  return {
    title: input.title,
    isDraft: input.isDraft,
    includePurchase: input.includePurchase,
    skus: input.skus.map(({ basketPrice, ...sku }) => ({
      ...sku,
      ourPrice: commonOurPrice(rows, sku.skuId) ?? basketPrice,
    })),
    competitors,
    entries,
    skuStats: skuStats(rows, input.metrics),
    pi: {
      code: input.metrics.pi.metric.code,
      name: input.metrics.pi.metric.name.ru,
      formula: input.metrics.pi.formula,
      decimals: input.metrics.pi.metric.decimals,
      isPercent: false,
    },
    piValues,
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
    if (
      row.skuId !== skuId ||
      price === null ||
      row.values[FormulaField.IsBazaar] === true
    )
      continue;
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
