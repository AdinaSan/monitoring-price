import { strFromU8, unzipSync } from 'fflate';
import {
  ChainKind,
  MarketStatus,
  MetricFormat,
  RowAvailability,
  RowStatus,
  StoreRole,
} from '../../../common/enums';
import { STANDARD_METRICS } from '../../metrics/defaults/standard-metrics';
import { compileFormula } from '../../metrics/formula';
import type { ActiveMetric } from '../../metrics/metrics.service';
import type { PiSourceRow } from '../../pi/domain/pi-source-row';
import { WorkbookWriter } from '../xlsx/workbook-writer';
import { assembleExport, type BasketSku } from './assemble';
import { buildDetailsSheet, buildSummarySheet } from './extra-sheets';
import { buildMainSheet } from './main-sheet';
import { TEXTS } from './sheet-texts';

function metric(code: string): ActiveMetric {
  const def = STANDARD_METRICS.find((item) => item.code === code);
  if (def === undefined) throw new Error(code);
  return {
    metric: {
      ...def,
      is_standard: true,
      is_customized: false,
      default_formula: def.formula,
      fields: [],
      version: 1,
      updated_at: null,
    },
    formula: compileFormula(def.formula),
  };
}

const SKUS: BasketSku[] = ['milk', 'bread'].map((id, index) => ({
  skuId: id,
  km: index + 1,
  code: `SAP-${id}`,
  name: id,
  brand: null,
  category: null,
  spec: null,
  basketPrice: 10_000,
  ourRegularPrice: null,
  promoUntil: null,
  salesQty: 10,
  purchasePrice: 8_000,
}));

function source(
  chain: string,
  sku: string,
  overrides: Partial<PiSourceRow> = {},
): PiSourceRow {
  return {
    rowId: `${chain}:${sku}`,
    taskId: chain,
    marketStatus: MarketStatus.Approved,
    chainId: chain,
    chainKind: ChainKind.Chain,
    storeId: chain,
    storeRole: StoreRole.Primary,
    regionId: 'tashkent',
    skuId: sku,
    categoryId: null,
    kmNumber: null,
    rowStatus: RowStatus.OfficeChecked,
    availability: RowAvailability.InStock,
    shelfPrice: 11_000,
    regularPrice: null,
    cardPrice: null,
    isPromo: false,
    promo: null,
    pricePerOurPack: null,
    isBazaarRange: false,
    bazaarAvgPrice: null,
    ourPrice: 10_000,
    salesQty: 10,
    purchasePrice: null,
    ...overrides,
  };
}

const data = assembleExport({
  title: 'KVI',
  isDraft: true,
  includePurchase: true,
  skus: SKUS,
  sources: [
    source('makro', 'milk'),
    source('makro', 'bread', { availability: RowAvailability.OutOfStock }),
    source('chorsu', 'milk', { chainKind: ChainKind.Bazaar, ourPrice: 9_000 }),
  ],
  notes: new Map(),
  photoUrls: new Map([['makro:milk', ['https://admin/photos/1']]]),
  chainNames: new Map([
    ['makro', 'Makro'],
    ['chorsu', 'Чорсу'],
  ]),
  regionNames: new Map(),
  metrics: {
    pi: metric('pi'),
    median: metric('market_median'),
    min: metric('min_price'),
    max: metric('max_price'),
  },
  summaryMetrics: [metric('coverage'), metric('promo_share')],
  detailNotes: new Map(),
});

describe('export workbook (BE-5.10)', () => {
  it('main sheet: template headers, a block per competitor, PI live or from the server', () => {
    const sheet = buildMainSheet(data);
    const [top, sub, piRow, milk, bread] = sheet.rows;
    expect(top?.[0]).toMatchObject({ value: 'КМ' });
    expect(top?.[12]).toMatchObject({ value: 'Чорсу', span: 6 });
    expect(top?.[18]).toMatchObject({ value: 'Makro' });
    expect(sub?.[12]).toMatchObject({ value: 'Розн цена' });
    expect(piRow?.[0]).toMatchObject({ value: TEXTS.draft });
    expect(piRow?.[23]).toMatchObject({ kind: 'formula', array: true });
    // Чорсу сравнивается со своей ценой (9 000), а не с колонкой G — число из системы.
    expect(piRow?.[17]).toMatchObject({
      kind: 'number',
      value: 9_000 / 11_000,
    });
    expect(milk?.[18]).toMatchObject({ kind: 'number', value: 11_000 });
    expect(milk?.[21]).toMatchObject({ value: 'https://admin/photos/1' });
    expect(milk?.[22]).toMatchObject({ kind: 'formula', formula: 'S4*J4' });
    expect(bread?.[18]).toBeNull();
    expect(bread?.[20]).toMatchObject({ value: TEXTS.notFound });
  });

  it('summary: coverage of the whole basket, promo share from the server', () => {
    const [, , makro] = buildSummarySheet(data).rows;
    expect(makro?.[0]).toMatchObject({ value: 'Makro' });
    expect(makro?.[1]).toMatchObject({ kind: 'formula', array: true });
    expect(makro?.[2]).toMatchObject({ kind: 'formula', array: true });
    expect(makro?.[3]).toMatchObject({ kind: 'number', value: 0 });
    expect(data.summary[0]?.values.get('makro|tashkent')).toBe(0.5);
    expect(data.summary[0]?.metric.isPercent).toBe(
      STANDARD_METRICS.find((item) => item.code === 'coverage')?.format ===
        MetricFormat.Percent,
    );
  });

  it('details: every collected row with its deviation from our price', () => {
    const [header, ...rows] = buildDetailsSheet(data).rows;
    expect(header?.[0]).toMatchObject({ value: 'Конкурент' });
    expect(rows).toHaveLength(3);
    const [comparison, our, deviation] = (rows[0] ?? []).slice(13, 16);
    expect(comparison).toMatchObject({ kind: 'number', value: 11_000 });
    expect(our).toMatchObject({ kind: 'number', value: 10_000 });
    expect(deviation).toMatchObject({ kind: 'number' });
    expect(deviation?.kind === 'number' && deviation.value).toBeCloseTo(0.1);
  });

  it('writer marks array formulas in the sheet XML', async () => {
    const file = await new WorkbookWriter().write([
      buildMainSheet(data),
      buildSummarySheet(data),
    ]);
    const entries = unzipSync(new Uint8Array(file));
    const main = strFromU8(
      entries['xl/worksheets/sheet1.xml'] ?? new Uint8Array(),
    );
    expect(main).toContain('<f t="array" ref="X3">IFERROR(');
    expect(main).not.toContain('<f t="array" ref="R3">');
    expect(main).toContain('<f>G4*J4</f>');
    expect(main).not.toMatch(/<f[^>]*>=/);
    const summary = strFromU8(
      entries['xl/worksheets/sheet2.xml'] ?? new Uint8Array(),
    );
    expect(summary).toContain('<f t="array" ref="B3">');
  });
});
