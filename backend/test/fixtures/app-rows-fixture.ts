import {
  AssignmentKind,
  MarketStatus,
  RowAvailability,
  RowStatus,
} from '../../src/common/enums';
import { addMs, MS_PER_DAY } from '../../src/common/time/clock';
import { taskRows, tasks, waves } from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';
import { one, seedRowsCatalog } from './app-rows-catalog';

/** Строка прошлой волны: статус, наличие, цены. */
type PastRow = readonly [
  RowStatus,
  RowAvailability | null,
  number | null,
  number | null,
];

export interface AppRowsFixture {
  categoryIds: { dairy: string; bread: string };
  /** Текущая волна W51: задание оператора A (Ташкент), строки по SKU. */
  task: { id: string; waveId: string; regionId: string };
  rows: {
    milk: string;
    kefir: string;
    bread: string;
    salt: string;
    checked: string;
  };
  /** Задание оператора B того же региона и свободное задание в Самарканде. */
  otherTaskId: string;
  freeTaskId: string;
  freeTaskRowId: string;
  operators: { a: string; b: string };
}

export const CURRENT_WAVE_START = new Date('2026-12-14T00:00:00+05:00');
const WEEK_MS = 7 * MS_PER_DAY;
const COLLECTION_MS = 3 * MS_PER_DAY;
const ISO_WEEK = 51;

/**
 * Маркет Makro (Ташкент) в трёх волнах KVI: W49 «Утверждено», W50 «Собрано» (часть строк
 * «Проверено офисом»), W51 активна. Прошлые цены: молоко 14 500/16 900 (W50, проверено офисом),
 * кефир 8 000 (W49: в W50 не проверен), хлеб 5 000 (W49: в W50 нет в наличии), соль — нет.
 */
export async function seedAppRowsFixture(
  ctx: DbTestApp,
): Promise<AppRowsFixture> {
  const { db } = ctx.database;
  const { regions } = ctx.fixtures;
  const { storeIds, categoryIds, basketId, versionId, items, operators } =
    await seedRowsCatalog(ctx);
  const { a, b } = operators;
  const [storeId, store2, store3] = storeIds;

  const wave = async (weeksAgo: number) => {
    const startsAt = addMs(CURRENT_WAVE_START, -weeksAgo * WEEK_MS);
    return one(
      await db
        .insert(waves)
        .values({
          basketId,
          basketVersionId: versionId,
          isoYear: 2026,
          number: ISO_WEEK - weeksAgo,
          startsAt,
          endsAt: addMs(startsAt, COLLECTION_MS),
          weightsFrozenAt: startsAt,
        })
        .returning(),
    ).id;
  };
  const task = async (
    waveId: string,
    storeId: string | undefined,
    regionId: string,
    operatorId: string | null,
    status = MarketStatus.NotStarted,
  ) =>
    one(
      await db
        .insert(tasks)
        .values({
          waveId,
          storeId: storeId ?? '',
          regionId,
          operatorId,
          assignmentKind: operatorId === null ? null : AssignmentKind.Permanent,
          status,
          approvedAt:
            status === MarketStatus.Approved ? CURRENT_WAVE_START : null,
        })
        .returning(),
    ).id;
  const rowsOf = async (
    taskId: string,
    storeId: string,
    past: readonly PastRow[] = [],
  ) =>
    db
      .insert(taskRows)
      .values(
        items.map((item, index) => {
          const [status, availability, shelfPrice, regularPrice] = past[
            index
          ] ?? [RowStatus.NotMarked, null, null, null];
          return {
            taskId,
            basketItemId: item.id,
            skuId: item.skuId,
            storeId,
            status,
            availability,
            shelfPrice,
            regularPrice,
          };
        }),
      )
      .returning();

  const IN = RowAvailability.InStock;
  const w49 = await wave(2);
  await rowsOf(
    await task(w49, storeId, regions.tashkent, a, MarketStatus.Approved),
    storeId,
    [
      [RowStatus.Entered, IN, 13_000, null],
      [RowStatus.Entered, IN, 8_000, null],
      [RowStatus.Entered, IN, 5_000, null],
    ],
  );
  const w50 = await wave(1);
  await rowsOf(
    await task(w50, storeId, regions.tashkent, a, MarketStatus.Collected),
    storeId,
    [
      [RowStatus.OfficeChecked, IN, 14_500, 16_900],
      [RowStatus.Entered, IN, 9_000, null],
      [RowStatus.OfficeChecked, RowAvailability.OutOfStock, null, null],
    ],
  );
  const w51 = await wave(0);
  const taskId = await task(w51, storeId, regions.tashkent, a);
  const current = await rowsOf(taskId, storeId, [
    [RowStatus.NotMarked, null, null, null],
    [RowStatus.NotMarked, null, null, null],
    [RowStatus.NotMarked, null, null, null],
    [RowStatus.NotMarked, null, null, null],
    [RowStatus.OfficeChecked, IN, 20_000, null],
  ]);
  const otherTaskId = await task(w51, store2, regions.tashkent, b);
  const freeTaskId = await task(w51, store3, regions.samarkand, null);
  const freeRows = await rowsOf(freeTaskId, store3);
  const id = (index: number) => current[index]?.id ?? '';
  return {
    categoryIds,
    task: { id: taskId, waveId: w51, regionId: regions.tashkent },
    rows: {
      milk: id(0),
      kefir: id(1),
      bread: id(2),
      salt: id(3),
      checked: id(4),
    },
    otherTaskId,
    freeTaskId,
    freeTaskRowId: freeRows[0]?.id ?? '',
    operators,
  };
}
