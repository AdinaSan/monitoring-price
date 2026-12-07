import {
  ChainKind,
  MarketStatus,
  PromoIndexRule,
  RowAvailability,
  RowStatus,
  StoreRole,
} from '../../../common/enums';
import { FormulaField } from '../../metrics/formula';
import { competitorPrice } from './competitor-price';
import type { PiSourceRow } from './pi-source-row';
import { buildPiRows } from './pi-rows';

const OUR = 10000;

function source(overrides: Partial<PiSourceRow> = {}): PiSourceRow {
  return {
    rowId: 'row-1',
    taskId: 'task-1',
    marketStatus: MarketStatus.Approved,
    chainId: 'havas',
    chainKind: ChainKind.Chain,
    storeId: 'store-a',
    storeRole: StoreRole.Primary,
    regionId: 'tashkent',
    skuId: 'sku-1',
    categoryId: null,
    kmNumber: null,
    rowStatus: RowStatus.Entered,
    availability: RowAvailability.InStock,
    shelfPrice: 12000,
    regularPrice: null,
    cardPrice: null,
    isPromo: false,
    promo: null,
    pricePerOurPack: null,
    isBazaarRange: false,
    bazaarAvgPrice: null,
    ourPrice: OUR,
    salesQty: 100,
    purchasePrice: null,
    ...overrides,
  };
}

const price = (overrides: Partial<PiSourceRow>) =>
  competitorPrice(source(overrides)).price;

describe('competitor price for PI (BE-5.07, Q-41, Q-44)', () => {
  it('shelf price, per our pack when converted; none when out of stock', () => {
    expect(price({})).toBe(12000);
    expect(price({ pricePerOurPack: 11000 })).toBe(11000);
    expect(price({ availability: RowAvailability.OutOfStock })).toBeNull();
    expect(price({ availability: null })).toBeNull();
  });

  it('analogue and bazaar range', () => {
    expect(
      price({ availability: RowAvailability.Analog, pricePerOurPack: 9000 }),
    ).toBe(9000);
    expect(
      price({
        chainKind: ChainKind.Bazaar,
        isBazaarRange: true,
        bazaarAvgPrice: 10500,
      }),
    ).toBe(10500);
  });

  it('promo rules: N+M per unit, card price when counted, shelf price otherwise', () => {
    const onePlusOne = {
      indexRule: PromoIndexRule.Count,
      paidQty: 1,
      freeQty: 1,
    };
    expect(price({ isPromo: true, promo: onePlusOne, shelfPrice: 16000 })).toBe(
      8000,
    );
    const twoPlusOne = { ...onePlusOne, paidQty: 2 };
    expect(price({ isPromo: true, promo: twoPlusOne, shelfPrice: 15000 })).toBe(
      10000,
    );
    const card = {
      indexRule: PromoIndexRule.Count,
      paidQty: null,
      freeQty: null,
    };
    expect(price({ isPromo: true, promo: card, cardPrice: 11000 })).toBe(11000);
    for (const indexRule of [PromoIndexRule.Exclude, PromoIndexRule.Separate]) {
      expect(
        price({
          isPromo: true,
          promo: { ...card, indexRule },
          cardPrice: 11000,
        }),
      ).toBe(12000);
    }
  });

  it('a price 2× away from ours waits for the office check', () => {
    expect(competitorPrice(source({ shelfPrice: 20000 }))).toMatchObject({
      price: null,
      pendingCheck: true,
    });
    expect(price({ shelfPrice: 5000 })).toBeNull();
    expect(
      price({ shelfPrice: 20000, rowStatus: RowStatus.OfficeChecked }),
    ).toBe(20000);
  });
});

describe('buildPiRows: primary store, reserve only for missing SKUs (Q-43)', () => {
  it('takes the primary store when the SKU is found there', () => {
    const rows = buildPiRows([
      source({
        storeId: 'reserve',
        storeRole: StoreRole.Reserve,
        shelfPrice: 9000,
      }),
      source({ storeId: 'primary', shelfPrice: 12000 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.values[FormulaField.CompetitorPrice]).toBe(12000);
  });

  it('falls back to the reserve store when the primary has no price', () => {
    const rows = buildPiRows([
      source({
        storeId: 'primary',
        availability: RowAvailability.OutOfStock,
      }),
      source({
        rowId: 'row-2',
        storeId: 'reserve',
        storeRole: StoreRole.Reserve,
        shelfPrice: 9000,
      }),
    ]);
    expect(rows[0]).toMatchObject({
      sourceRowId: 'row-2',
      values: {
        [FormulaField.CompetitorPrice]: 9000,
        [FormulaField.Found]: true,
      },
    });
  });

  it('keeps an unfound row so coverage counts it', () => {
    const rows = buildPiRows([
      source({ availability: RowAvailability.OutOfStock }),
      source({ skuId: 'sku-2' }),
    ]);
    expect(rows.map((row) => row.values[FormulaField.Found])).toEqual([
      false,
      true,
    ]);
  });
});
