import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { BasketFrequency, SystemParameterKey } from '../../../common/enums';
import {
  basketCompetitors,
  basketSchedules,
  basketStores,
  baskets,
  chains,
  stores,
  systemParameters,
} from '../../schema';
import type { SeedDatabase, Seeder } from '../seeder.interface';
import { BASKET_DEFINITIONS, lastVersionOf } from './basket-definitions';
import { chainNameOf } from './competitors.seeder';
import { FALLBACK_COLLECTION_DAYS } from './dev-seed.constants';
import { isDevSeedAllowed } from './dev-seed.guard';
import { loadDataset } from './fixtures.loader';

const SEEDER_NAME = 'dev-baskets';

const COLLECTION_DAYS_KEY: Readonly<
  Record<BasketFrequency, SystemParameterKey>
> = {
  [BasketFrequency.Once]: SystemParameterKey.CollectionDaysWeek,
  [BasketFrequency.Week]: SystemParameterKey.CollectionDaysWeek,
  [BasketFrequency.TwoWeeks]: SystemParameterKey.CollectionDaysTwoWeeks,
  [BasketFrequency.Month]: SystemParameterKey.CollectionDaysMonth,
};

/** Срок сбора из параметров системы (Q-08); если параметра нет — значение по умолчанию. */
async function collectionDaysFor(
  db: SeedDatabase,
  frequency: BasketFrequency,
): Promise<number> {
  const [row] = await db
    .select({ value: systemParameters.value })
    .from(systemParameters)
    .where(eq(systemParameters.key, COLLECTION_DAYS_KEY[frequency]));
  return typeof row?.value === 'number'
    ? row.value
    : FALLBACK_COLLECTION_DAYS[frequency];
}

/**
 * Корзины KVI и First Price: расписание, список конкурентов и привязка к маркетам
 * (все маркеты конкурентов корзины). Существующие корзины и расписания не меняются.
 */
export const devBasketsSeeder: Seeder = {
  name: SEEDER_NAME,
  async run(context) {
    if (!isDevSeedAllowed(context, SEEDER_NAME)) {
      return;
    }
    const { db, logger } = context;
    for (const definition of BASKET_DEFINITIONS) {
      await db
        .insert(baskets)
        .values({
          code: definition.code,
          name: definition.name,
          description: definition.description,
        })
        .onConflictDoNothing({ target: baskets.code });
      const [basket] = await db
        .select({ id: baskets.id })
        .from(baskets)
        .where(eq(baskets.code, definition.code));
      if (basket === undefined) {
        throw new Error(`${SEEDER_NAME}: basket ${definition.code} not found`);
      }
      await db
        .insert(basketSchedules)
        .values({
          basketId: basket.id,
          frequency: definition.frequency,
          startWeekday: definition.startWeekday,
          collectionDays: await collectionDaysFor(db, definition.frequency),
        })
        .onConflictDoNothing({ target: basketSchedules.basketId });

      const names = loadDataset(lastVersionOf(definition).set).competitors.map(
        chainNameOf,
      );
      const chainRows = await db
        .select({ id: chains.id })
        .from(chains)
        .where(
          and(
            inArray(
              sql`lower(${chains.name})`,
              names.map((name) => name.toLowerCase()),
            ),
            isNull(chains.archivedAt),
          ),
        );
      if (chainRows.length !== names.length) {
        throw new Error(
          `${SEEDER_NAME}: ${definition.code} competitors not loaded, run dev-competitors first`,
        );
      }
      const chainIds = chainRows.map((row) => row.id);
      await db
        .insert(basketCompetitors)
        .values(chainIds.map((chainId) => ({ basketId: basket.id, chainId })))
        .onConflictDoNothing();
      const storeRows = await db
        .select({ id: stores.id })
        .from(stores)
        .where(inArray(stores.chainId, chainIds));
      await db
        .insert(basketStores)
        .values(
          storeRows.map((store) => ({
            basketId: basket.id,
            storeId: store.id,
          })),
        )
        .onConflictDoNothing();
      logger.log(
        `${SEEDER_NAME}: ${definition.code} — ${chainIds.length} competitors, ${storeRows.length} stores`,
      );
    }
  },
};
