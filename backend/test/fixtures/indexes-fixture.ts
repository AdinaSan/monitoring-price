import { asc, eq } from 'drizzle-orm';
import { ChainKind, MarketStatus } from '../../src/common/enums';
import type { XlsxRow } from '../../src/common/xlsx/xlsx.types';
import {
  basketItemCommercials,
  basketItems,
  chains,
  tasks,
  waves,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';
import { xlsxOf } from '../utils/xlsx-files';
import { seedAppRowsFixture } from './app-rows-fixture';

/** Наши цены и продажи первых трёх SKU корзины KVI; цены Makro в W49 (утверждена): 13 000, 8 000, 5 000. */
export const OUR = [
  { price: 12_000, qty: 10 },
  { price: 8_000, qty: 20 },
  { price: 5_000, qty: 30 },
];
/** PI Makro в W49: Σ(наша × Q) / Σ(конкурент × Q) = 430 000 / 440 000. */
export const W49_PI = 430_000 / 440_000;
export const SKU = {
  milk: '101010102-00005',
  kefir: '101010102-00007',
} as const;

export interface IndexesFixture {
  basketId: string;
  /** Утверждённая волна W49 (Makro, Ташкент). */
  approvedWave: string;
  categoryIds: { dairy: string; bread: string };
}

/**
 * Корзина KVI из фикстуры строк (W49 утверждена, W50 собрана, W51 активна) с нашими ценами и
 * объёмами продаж, плюс сети Havas и Baraka для загрузки прошлых волн.
 */
export async function seedIndexesFixture(
  ctx: DbTestApp,
): Promise<IndexesFixture> {
  const rowsFixture = await seedAppRowsFixture(ctx);
  const { db } = ctx.database;
  const items = await db
    .select({ id: basketItems.id })
    .from(basketItems)
    .orderBy(asc(basketItems.sortOrder));
  for (const [index, item] of items.entries()) {
    const our = OUR[index];
    await db
      .update(basketItems)
      .set({ ourPrice: our?.price ?? 1_000 })
      .where(eq(basketItems.id, item.id));
    await db
      .insert(basketItemCommercials)
      .values({ basketItemId: item.id, salesQty: our?.qty ?? 1 });
  }
  await db.insert(chains).values([
    { name: 'Havas', kind: ChainKind.Chain },
    { name: 'Baraka', kind: ChainKind.Chain },
  ]);
  const [approved] = await db
    .select({ waveId: tasks.waveId })
    .from(tasks)
    .where(eq(tasks.status, MarketStatus.Approved));
  const [wave] = await db
    .select({ basketId: waves.basketId })
    .from(waves)
    .where(eq(waves.id, approved?.waveId ?? ''));
  return {
    basketId: wave?.basketId ?? '',
    approvedWave: approved?.waveId ?? '',
    categoryIds: rowsFixture.categoryIds,
  };
}

/**
 * Лист прошлой волны в формате upd.xlsx: строка заголовка с блоками конкурентов, под ней —
 * «Розн цена», затем строка PI (пустая в колонках шаблона) и строки SKU.
 * Строка SKU: код, наша цена, объём, цены Makro, Havas, Baraka и неизвестной сети.
 */
export function historyFile(
  rows: readonly (readonly [string, number, number, ...XlsxRow])[],
): Promise<Buffer> {
  return xlsxOf([
    [
      'КМ',
      'Сап код',
      'Наименование SKU',
      'Розн цена Korzinka',
      'Объём продаж (посл 10дн)',
      'Makro',
      'Цена без акции (*)',
      'Havas',
      'Baraka',
      'Korzinka Mini',
    ],
    [
      null,
      null,
      null,
      null,
      null,
      'Розн цена',
      null,
      'Розн цена',
      'Розн цена',
      'Розн цена',
    ],
    [null, null, null, null, null, 0.93, null, 0.96, 1.09, null],
    ...rows.map(([code, our, qty, ...prices]) => {
      const [makro = null, havas = null, baraka = null, unknown = null] =
        prices;
      return [
        1,
        code,
        `SKU ${code}`,
        our,
        qty,
        makro,
        null,
        havas,
        baraka,
        unknown,
      ];
    }),
  ]);
}

/** Файл W45: молоко у трёх сетей (медиана 12 500), кефир — только у Makro; неизвестный код. */
export const W45_ROWS = [
  [SKU.milk, 12_000, 10, 13_000, 12_500, 11_000, 9_999],
  [SKU.kefir, 8_000, 20, 8_500, 'Товар отсутствует', 0, null],
  ['999999999-00001', 1_000, 5, 1_100, null, null, null],
] as const;

/** PI Makro в W45: (12 000 × 10 + 8 000 × 20) / (13 000 × 10 + 8 500 × 20). */
export const W45_MAKRO_PI = 280_000 / 300_000;
