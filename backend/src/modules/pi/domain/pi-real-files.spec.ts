import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  ChainKind,
  MarketStatus,
  RowAvailability,
  RowStatus,
  StoreRole,
} from '../../../common/enums';
import { STANDARD_METRICS } from '../../metrics/defaults/standard-metrics';
import { compileFormula } from '../../metrics/formula';
import { PiSlice, piItems } from './pi-calculation';
import type { PiSourceRow } from './pi-source-row';
import { buildPiRows } from './pi-rows';

/**
 * BE-5.08: PI по реальным файлам отдела ценообразования (`KVI 04.11.2026`, `First Price 12.11.2026`)
 * и эталону `upd` совпадает с Excel до 0,01 (по факту — до 1e-9). Считается тем же путём, что в API:
 * цена конкурента → строки сети → формула `pi` из справочника метрик.
 */
const FIXTURES = join(__dirname, '../../../../test/fixtures/excel');
const EXCEL_DIGITS = 9;
const REGION = 'tashkent';

const BasketItems = z.array(
  z.object({
    sap_code: z.string(),
    sales_qty: z.number(),
    our_price: z.number(),
  }),
);
const Prices = z.array(
  z.object({
    sap_code: z.string(),
    competitor: z.string(),
    shelf_price: z.number().nullable(),
    found: z.boolean(),
  }),
);
const Competitors = z.array(
  z.object({ id: z.string(), kind: z.enum(['chain', 'bazaar']) }),
);
const StorePrices = z.array(
  z.object({ sap_code: z.string(), store_code: z.string(), price: z.number() }),
);
const Pairs = z.array(
  z.object({ bazaar: z.string(), our_store_code: z.string() }),
);
const Expected = z.object({
  overall: z.array(
    z.object({ competitor: z.string(), excel_value: z.number().nullable() }),
  ),
});

function load<T>(
  dir: string,
  file: string,
  schema: z.ZodType<T>,
  fallback?: T,
): T {
  try {
    return schema.parse(
      JSON.parse(readFileSync(join(FIXTURES, dir, file), 'utf8')),
    );
  } catch (error) {
    if (fallback !== undefined) return fallback;
    throw error;
  }
}

/** Строки сбора из файла: всё утверждено и проверено офисом (так данные попадают в официальный PI). */
function sources(dir: string): PiSourceRow[] {
  const basket = load(dir, 'basket_items.json', BasketItems);
  const prices = load(dir, 'competitor_prices.json', Prices);
  const kinds = new Map(
    load(dir, 'competitors.json', Competitors).map((c) => [c.id, c.kind]),
  );
  const storePrices = load(dir, 'our_store_prices.json', StorePrices, []);
  const pairs = new Map(
    load(dir, 'store_pairs.json', Pairs, []).map((p) => [
      p.bazaar,
      p.our_store_code,
    ]),
  );
  const items = new Map(basket.map((item) => [item.sap_code, item]));
  return prices.flatMap((price) => {
    const item = items.get(price.sap_code);
    if (item === undefined) return [];
    const pairedStore = pairs.get(price.competitor);
    const zonal = storePrices.find(
      (entry) =>
        entry.sap_code === price.sap_code && entry.store_code === pairedStore,
    );
    return [
      {
        rowId: `${price.competitor}:${price.sap_code}`,
        taskId: price.competitor,
        marketStatus: MarketStatus.Approved,
        chainId: price.competitor,
        chainKind:
          kinds.get(price.competitor) === 'bazaar'
            ? ChainKind.Bazaar
            : ChainKind.Chain,
        storeId: price.competitor,
        storeRole: StoreRole.Primary,
        regionId: REGION,
        skuId: price.sap_code,
        categoryId: null,
        kmNumber: null,
        rowStatus: RowStatus.OfficeChecked,
        availability: price.found
          ? RowAvailability.InStock
          : RowAvailability.OutOfStock,
        shelfPrice: price.found ? price.shelf_price : null,
        regularPrice: null,
        cardPrice: null,
        isPromo: false,
        promo: null,
        pricePerOurPack: null,
        isBazaarRange: false,
        bazaarAvgPrice: null,
        ourPrice: zonal?.price ?? item.our_price,
        salesQty: item.sales_qty,
        purchasePrice: null,
      },
    ];
  });
}

const piFormula = compileFormula(
  STANDARD_METRICS.find((metric) => metric.code === 'pi')?.formula ?? '',
);

describe.each(['kvi-2026-11-04', 'first-price-2026-11-12', 'reference-upd'])(
  'PI on the real file %s matches Excel (BE-5.08)',
  (dir) => {
    const items = piItems(buildPiRows(sources(dir)), piFormula).filter(
      (item) => item.slice === PiSlice.Chain,
    );
    const expected = load(dir, 'expected_pi.json', Expected).overall;

    it.each(
      expected.map((entry) => [entry.competitor, entry.excel_value] as const),
    )('%s', (competitor, excelValue) => {
      const item = items.find((candidate) => candidate.chainId === competitor);
      if (excelValue === null) {
        // В Excel `#DIV/0!`: у конкурента ничего не найдено — PI пуст.
        expect(item?.pi ?? null).toBeNull();
      } else {
        expect(item?.pi).toBeCloseTo(excelValue, EXCEL_DIGITS);
      }
    });
  },
);
