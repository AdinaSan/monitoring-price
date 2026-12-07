import { eq } from 'drizzle-orm';
import {
  LockReleaseReason,
  MarketStatus,
  RowAvailability,
  RowStatus,
  RowWarning,
  UserRole,
} from '../../src/common/enums';
import {
  photos,
  rowPhotos,
  taskLocks,
  taskRows,
  tasks,
  userRegions,
  users,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';
import { one } from './app-rows-catalog';
import { type AppRowsFixture, seedAppRowsFixture } from './app-rows-fixture';

/** «Сейчас» в тестах дашборда: 15 декабря, 12:00 по Ташкенту, волна 51 идёт (14–16 дек). */
export const DASHBOARD_NOW = new Date('2026-12-15T07:00:00Z');
const PHOTO_MIME = 'image/jpeg';
const PHOTO_BYTES = 1_024;

export interface DashboardFixture extends AppRowsFixture {
  photos: { milkTashkent: string; milkSamarkand: string };
  /** Оператор Самарканда — для проверки 403 по региону. */
  samarkandOperator: string;
  w50TaskId: string;
}

/**
 * Данные дашборда поверх `seedAppRowsFixture`: оператор A в маркете (активная блокировка) и
 * отметил молоко 14.12 и кефир 15.12 («Внимание», +50 % к 8 000), свободный маркет Самарканда —
 * молоко 15.12, он «В работе» без блокировки (брошен); прошлый визит A в W50 8.12 (90 мин); фото молока в Ташкенте и Самарканде
 * и одно фото с файлом, удалённым по сроку хранения.
 */
export async function seedDashboardFixture(
  ctx: DbTestApp,
): Promise<DashboardFixture> {
  const fx = await seedAppRowsFixture(ctx);
  const { db } = ctx.database;
  const { a, b } = fx.operators;
  const at = (iso: string) => new Date(iso);
  await db
    .update(tasks)
    .set({
      status: MarketStatus.InProgress,
      startedAt: at('2026-12-15T04:00:00Z'),
    })
    .where(eq(tasks.id, fx.task.id));
  const enter = (
    rowId: string,
    values: Partial<typeof taskRows.$inferInsert>,
  ) => db.update(taskRows).set(values).where(eq(taskRows.id, rowId));
  await enter(fx.rows.milk, {
    status: RowStatus.Entered,
    availability: RowAvailability.InStock,
    shelfPrice: 14_000,
    enteredBy: a,
    enteredAt: at('2026-12-14T06:00:00Z'),
  });
  await enter(fx.rows.kefir, {
    status: RowStatus.Attention,
    availability: RowAvailability.InStock,
    shelfPrice: 12_000,
    warnings: [RowWarning.PriceDeviation],
    enteredBy: a,
    enteredAt: at('2026-12-15T05:00:00Z'),
  });
  await db
    .update(tasks)
    .set({ status: MarketStatus.InProgress })
    .where(eq(tasks.id, fx.freeTaskId));
  await enter(fx.freeTaskRowId, {
    status: RowStatus.Entered,
    availability: RowAvailability.InStock,
    shelfPrice: 15_000,
    enteredBy: b,
    enteredAt: at('2026-12-15T06:00:00Z'),
  });
  const w50Task = one(
    await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.status, MarketStatus.Collected)),
  );
  await db.insert(taskLocks).values([
    {
      taskId: fx.task.id,
      lockedBy: a,
      lockedAt: at('2026-12-15T04:00:00Z'),
      lastActivityAt: at('2026-12-15T05:00:00Z'),
      expiresAt: at('2026-12-15T08:00:00Z'),
    },
    {
      taskId: w50Task.id,
      lockedBy: a,
      lockedAt: at('2026-12-08T05:00:00Z'),
      lastActivityAt: at('2026-12-08T06:30:00Z'),
      expiresAt: at('2026-12-08T09:30:00Z'),
      releasedAt: at('2026-12-08T06:30:00Z'),
      releaseReason: LockReleaseReason.Finished,
    },
  ]);
  const photo = async (
    taskId: string,
    operatorId: string,
    rowId: string,
    key: string,
    createdAt: Date,
    fileDeletedAt: Date | null = null,
  ) => {
    const row = one(
      await db
        .insert(photos)
        .values({
          taskId,
          operatorId,
          fileKey: key,
          mimeType: PHOTO_MIME,
          sizeBytes: PHOTO_BYTES,
          takenAt: createdAt,
          createdAt,
          fileDeletedAt,
        })
        .returning(),
    );
    await db.insert(rowPhotos).values({ rowId, photoId: row.id });
    return row.id;
  };
  const milkTashkent = await photo(
    fx.task.id,
    a,
    fx.rows.milk,
    'test/milk-tashkent.jpg',
    at('2026-12-14T06:01:00Z'),
  );
  const milkSamarkand = await photo(
    fx.freeTaskId,
    b,
    fx.freeTaskRowId,
    'test/milk-samarkand.jpg',
    at('2026-12-15T06:01:00Z'),
  );
  await photo(
    fx.task.id,
    a,
    fx.rows.kefir,
    'test/kefir-deleted.jpg',
    at('2026-12-15T05:01:00Z'),
    at('2026-12-15T06:30:00Z'),
  );
  const samarkandOperator = one(
    await db
      .insert(users)
      .values({
        role: UserRole.Operator,
        fullName: 'Малика Турсунова',
        phone: '+998901000109',
      })
      .returning(),
  ).id;
  await db.insert(userRegions).values({
    userId: samarkandOperator,
    regionId: ctx.fixtures.regions.samarkand,
  });
  ctx.clock.set(DASHBOARD_NOW);
  return {
    ...fx,
    photos: { milkTashkent, milkSamarkand },
    samarkandOperator,
    w50TaskId: w50Task.id,
  };
}
