import { Inject, Injectable } from '@nestjs/common';
import { and, arrayContains, asc, eq, inArray, isNull } from 'drizzle-orm';
import {
  type BasketComposition,
  BasketVersionStatus,
  type SkuSet,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketItemCommercials,
  basketItems,
  baskets,
  basketSkus,
  basketVersions,
  ourStorePrices,
  ourStores,
  skus,
  skuSales,
  skuStorePrices,
} from '../../database/schema';
import type {
  Composition,
  DesiredSku,
  DesiredStorePrice,
} from './domain/composition';

type SkuRef = Pick<DesiredSku, 'skuId' | 'skuCode' | 'skuName'>;

/** Кодов в одном запросе. */
const CODES_CHUNK = 1_000;

const SKU_REF = { skuId: skus.id, skuCode: skus.code, skuName: skus.name };

/** Чтение справочника и «Цен и продаж» для сборки состава корзины. */
@Injectable()
export class CompositionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  get executor(): DbExecutor {
    return this.db;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Блокировка корзины: состав одной корзины меняется по очереди. */
  async lock(
    tx: DbExecutor,
    basketId: string,
  ): Promise<{ archivedAt: Date | null } | undefined> {
    const [row] = await tx
      .select({ archivedAt: baskets.archivedAt })
      .from(baskets)
      .where(eq(baskets.id, basketId))
      .for('update');
    return row;
  }

  async source(executor: DbExecutor, basketId: string) {
    const [row] = await executor
      .select({
        id: baskets.id,
        code: baskets.code,
        composition: baskets.composition,
        setCode: baskets.setCode,
        archivedAt: baskets.archivedAt,
      })
      .from(baskets)
      .where(eq(baskets.id, basketId));
    return row;
  }

  async saveSource(
    tx: DbExecutor,
    basketId: string,
    values: {
      composition: BasketComposition;
      setCode: SkuSet | null;
      actorId: string;
    },
  ): Promise<void> {
    await tx
      .update(baskets)
      .set({
        composition: values.composition,
        setCode: values.setCode,
        updatedBy: values.actorId,
      })
      .where(eq(baskets.id, basketId));
  }

  /** SKU, выбранные в корзину вручную (вместе с архивными — их видно в списке). */
  chosenSkus(basketId: string) {
    return this.db
      .select({
        id: skus.id,
        code: skus.code,
        name: skus.name,
        archivedAt: skus.archivedAt,
      })
      .from(basketSkus)
      .innerJoin(skus, eq(skus.id, basketSkus.skuId))
      .where(eq(basketSkus.basketId, basketId))
      .orderBy(asc(basketSkus.createdAt), asc(skus.name), asc(skus.id));
  }

  /** Какие из id — действующие SKU справочника. */
  async activeSkuIds(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: skus.id })
      .from(skus)
      .where(and(isNull(skus.archivedAt), inArray(skus.id, [...ids])));
    return rows.map((row) => row.id);
  }

  /** SKU справочника по кодам SAP (вместе с архивными). */
  async skusByCodes(codes: readonly string[]) {
    const found: {
      id: string;
      code: string;
      name: string;
      archivedAt: Date | null;
    }[] = [];
    for (let start = 0; start < codes.length; start += CODES_CHUNK) {
      found.push(
        ...(await this.db
          .select({
            id: skus.id,
            code: skus.code,
            name: skus.name,
            archivedAt: skus.archivedAt,
          })
          .from(skus)
          .where(inArray(skus.code, codes.slice(start, start + CODES_CHUNK)))),
      );
    }
    return found;
  }

  /** Действующие SKU набора, по названию. */
  skusOfSet(executor: DbExecutor, set: SkuSet): Promise<SkuRef[]> {
    return executor
      .select(SKU_REF)
      .from(skus)
      .where(and(isNull(skus.archivedAt), arrayContains(skus.sets, [set])))
      .orderBy(asc(skus.name), asc(skus.id));
  }

  /** Действующие SKU, выбранные в корзину вручную, в порядке выбора. */
  skusOfBasket(executor: DbExecutor, basketId: string): Promise<SkuRef[]> {
    return executor
      .select(SKU_REF)
      .from(basketSkus)
      .innerJoin(skus, eq(skus.id, basketSkus.skuId))
      .where(and(eq(basketSkus.basketId, basketId), isNull(skus.archivedAt)))
      .orderBy(asc(basketSkus.createdAt), asc(skus.name), asc(skus.id));
  }

  /** Действующие SKU по списку id (предпросмотр списка до создания корзины), по названию. */
  async skusByIds(
    executor: DbExecutor,
    ids: readonly string[],
  ): Promise<SkuRef[]> {
    if (ids.length === 0) return [];
    return executor
      .select(SKU_REF)
      .from(skus)
      .where(and(isNull(skus.archivedAt), inArray(skus.id, [...ids])))
      .orderBy(asc(skus.name), asc(skus.id));
  }

  async sales(executor: DbExecutor, skuIds: readonly string[]) {
    if (skuIds.length === 0)
      return new Map<
        string,
        { salesQty: number; purchasePrice: number | null }
      >();
    const rows = await executor
      .select({
        skuId: skuSales.skuId,
        salesQty: skuSales.salesQty,
        purchasePrice: skuSales.purchasePrice,
      })
      .from(skuSales)
      .where(inArray(skuSales.skuId, [...skuIds]));
    return new Map(rows.map(({ skuId, ...sales }) => [skuId, sales]));
  }

  /** Цены SKU в действующих наших магазинах. */
  async storePrices(
    executor: DbExecutor,
    skuIds: readonly string[],
  ): Promise<DesiredStorePrice[]> {
    if (skuIds.length === 0) return [];
    return executor
      .select({
        skuId: skuStorePrices.skuId,
        ourStoreId: skuStorePrices.ourStoreId,
        price: skuStorePrices.price,
        regularPrice: skuStorePrices.regularPrice,
        promoUntil: skuStorePrices.promoUntil,
      })
      .from(skuStorePrices)
      .innerJoin(ourStores, eq(ourStores.id, skuStorePrices.ourStoreId))
      .where(
        and(
          isNull(ourStores.archivedAt),
          inArray(skuStorePrices.skuId, [...skuIds]),
        ),
      )
      .orderBy(asc(skuStorePrices.skuId), asc(skuStorePrices.ourStoreId));
  }

  /** Активная версия корзины так, как её увидит сбор; undefined — версии нет. */
  async activeComposition(
    executor: DbExecutor,
    basketId: string,
  ): Promise<(Composition & { versionId: string }) | undefined> {
    const [version] = await executor
      .select({ id: basketVersions.id })
      .from(basketVersions)
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
    if (version === undefined) return undefined;
    const [items, storePrices] = await Promise.all([
      executor
        .select({
          skuId: basketItems.skuId,
          ourPrice: basketItems.ourPrice,
          ourRegularPrice: basketItems.ourRegularPrice,
          ourPromoUntil: basketItems.ourPromoUntil,
          salesQty: basketItemCommercials.salesQty,
          purchasePrice: basketItemCommercials.purchasePrice,
        })
        .from(basketItems)
        .leftJoin(
          basketItemCommercials,
          eq(basketItemCommercials.basketItemId, basketItems.id),
        )
        .where(eq(basketItems.versionId, version.id))
        .orderBy(asc(basketItems.sortOrder)),
      executor
        .select({
          skuId: basketItems.skuId,
          ourStoreId: ourStorePrices.ourStoreId,
          price: ourStorePrices.price,
          regularPrice: ourStorePrices.regularPrice,
        })
        .from(ourStorePrices)
        .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
        .where(eq(basketItems.versionId, version.id)),
    ]);
    return {
      versionId: version.id,
      items: items.map((item) => ({ ...item, salesQty: item.salesQty ?? 0 })),
      storePrices,
    };
  }
}
