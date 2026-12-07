import { and, eq, ne } from 'drizzle-orm';
import { BasketVersionStatus } from '../../../common/enums';
import {
  basketItemCommercials,
  basketItems,
  basketVersions,
  baskets,
  ourStorePrices,
  ourStores,
  skus,
} from '../../schema';
import type { SeedDatabase, Seeder } from '../seeder.interface';
import {
  BASKET_DEFINITIONS,
  type BasketVersionDefinition,
} from './basket-definitions';
import { isDevSeedAllowed } from './dev-seed.guard';
import { loadDataset, type FixtureDataset } from './fixtures.loader';
import { parseSalesPeriod } from '../../../common/utils/sales-period';

const SEEDER_NAME = 'dev-basket-versions';

/** Закупка 0 в Excel — «не заполнено» (SAP не отдал себестоимость), в БД это null. */
function purchasePriceOrNull(price: number): number | null {
  return price > 0 ? price : null;
}

async function loadItems(
  db: SeedDatabase,
  versionId: string,
  dataset: FixtureDataset,
): Promise<void> {
  const skuRows = await db.select({ id: skus.id, code: skus.code }).from(skus);
  const skuIdByCode = new Map(skuRows.map((row) => [row.code, row.id]));
  const purchaseBySap = new Map(
    dataset.skus.map((row) => [row.sap_code, row.purchase_price]),
  );

  const itemRows = dataset.items.map((item, sortOrder) => {
    const skuId = skuIdByCode.get(item.sap_code);
    if (skuId === undefined) {
      throw new Error(
        `${SEEDER_NAME}: sku ${item.sap_code} not found, run dev-catalog first`,
      );
    }
    return {
      versionId,
      skuId,
      ourPrice: item.our_price,
      ourRegularPrice: item.our_regular_price,
      ourPromoUntil: item.our_promo_until,
      sortOrder,
    };
  });
  const inserted = await db
    .insert(basketItems)
    .values(itemRows)
    .returning({ id: basketItems.id, skuId: basketItems.skuId });
  const itemIdBySap = new Map<string, string>();
  const itemIdBySku = new Map(inserted.map((row) => [row.skuId, row.id]));
  for (const item of dataset.items) {
    const id = itemIdBySku.get(skuIdByCode.get(item.sap_code) ?? '');
    if (id !== undefined) {
      itemIdBySap.set(item.sap_code, id);
    }
  }

  await db.insert(basketItemCommercials).values(
    dataset.items.flatMap((item) => {
      const basketItemId = itemIdBySap.get(item.sap_code);
      return basketItemId === undefined
        ? []
        : [
            {
              basketItemId,
              salesQty: item.sales_qty,
              purchasePrice: purchasePriceOrNull(
                purchaseBySap.get(item.sap_code) ?? 0,
              ),
            },
          ];
    }),
  );

  if (dataset.ourStorePrices.length === 0) {
    return;
  }
  const storeRows = await db
    .select({ id: ourStores.id, code: ourStores.code })
    .from(ourStores);
  const storeIdByCode = new Map(storeRows.map((row) => [row.code, row.id]));
  await db.insert(ourStorePrices).values(
    dataset.ourStorePrices.map((row) => {
      const basketItemId = itemIdBySap.get(row.sap_code);
      const ourStoreId = storeIdByCode.get(row.store_code);
      if (basketItemId === undefined || ourStoreId === undefined) {
        throw new Error(
          `${SEEDER_NAME}: no item or store for ${row.sap_code} / ${row.store_code}`,
        );
      }
      return { basketItemId, ourStoreId, price: row.price };
    }),
  );
}

async function loadVersion(
  db: SeedDatabase,
  basketId: string,
  definition: BasketVersionDefinition,
): Promise<string> {
  const [existing] = await db
    .select({ id: basketVersions.id })
    .from(basketVersions)
    .where(
      and(
        eq(basketVersions.basketId, basketId),
        eq(basketVersions.version, definition.version),
      ),
    );
  if (existing !== undefined) {
    return 'kept';
  }
  if (definition.status === BasketVersionStatus.Active) {
    const [otherActive] = await db
      .select({ id: basketVersions.id })
      .from(basketVersions)
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
          ne(basketVersions.version, definition.version),
        ),
      );
    if (otherActive !== undefined) {
      return 'skipped (another active version exists)';
    }
  }
  const dataset = loadDataset(definition.set);
  const period = parseSalesPeriod(
    dataset.meta.sales_period_header,
    definition.validFrom,
  );
  await db.transaction(async (tx) => {
    const [version] = await tx
      .insert(basketVersions)
      .values({
        basketId,
        version: definition.version,
        status: definition.status,
        validFrom: definition.validFrom,
        salesPeriodFrom: period?.from ?? null,
        salesPeriodTo: period?.to ?? null,
        activatedAt: new Date(`${definition.validFrom}T00:00:00Z`),
      })
      .returning({ id: basketVersions.id });
    if (version === undefined) {
      throw new Error(`${SEEDER_NAME}: version insert returned nothing`);
    }
    await loadItems(tx, version.id, dataset);
  });
  return `loaded ${dataset.items.length} items`;
}

/**
 * Версии корзин из Excel: состав с нашими ценами, закуп и объём продаж (секретная таблица),
 * цены First Price по K097/K083/K102. Апрельский KVI — заменённая версия 1, KVI от 04.11 —
 * активная версия 2. Уже созданная версия не перезаписывается (версии неизменяемы).
 */
export const devBasketVersionsSeeder: Seeder = {
  name: SEEDER_NAME,
  async run(context) {
    if (!isDevSeedAllowed(context, SEEDER_NAME)) {
      return;
    }
    const { db, logger } = context;
    for (const basketDefinition of BASKET_DEFINITIONS) {
      const [basket] = await db
        .select({ id: baskets.id })
        .from(baskets)
        .where(eq(baskets.code, basketDefinition.code));
      if (basket === undefined) {
        throw new Error(
          `${SEEDER_NAME}: basket ${basketDefinition.code} not found, run dev-baskets first`,
        );
      }
      for (const versionDefinition of basketDefinition.versions) {
        const outcome = await loadVersion(db, basket.id, versionDefinition);
        logger.log(
          `${SEEDER_NAME}: ${basketDefinition.code} v${versionDefinition.version} ${outcome}`,
        );
      }
    }
  },
};
