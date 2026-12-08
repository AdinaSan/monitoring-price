import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNull,
  or,
  sql,
  sum,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { BasketVersionStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketItemCommercials,
  basketItems,
  basketVersions,
  importSessions,
  skus,
  users,
  ourStores,
} from '../../database/schema';
import { containsPattern } from '../baskets/search-pattern';
import type { ComparableItem } from './comparison/version-comparison';

export type VersionRow = typeof basketVersions.$inferSelect;

export interface VersionRecord {
  readonly version: VersionRow;
  readonly itemsCount: number;
  readonly salesVolumeTotal: number;
  readonly createdByName: string | null;
  readonly activatedByName: string | null;
  readonly sourceFileName: string | null;
  readonly importId: string | null;
}

export interface VersionItemRecord extends ComparableItem {
  readonly id: string;
  readonly skuArchived: boolean;
  readonly sortOrder: number;
}

const creator = alias(users, 'version_creator');
const activator = alias(users, 'version_activator');

/** Версии корзины и их состав (BE-2.05): чтение для админки, сравнения и загрузки. */
@Injectable()
export class BasketVersionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async active(
    basketId: string,
    executor: DbExecutor = this.db,
  ): Promise<VersionRow | undefined> {
    const [row] = await executor
      .select()
      .from(basketVersions)
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
    return row;
  }

  async list(
    basketId: string,
    limit: number,
    offset: number,
  ): Promise<{ rows: VersionRecord[]; total: number }> {
    const where = eq(basketVersions.basketId, basketId);
    const [rows, [total]] = await Promise.all([
      this.records()
        .where(where)
        .orderBy(desc(basketVersions.version))
        .limit(limit)
        .offset(offset),
      this.db.select({ value: count() }).from(basketVersions).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(
    basketId: string,
    versionId: string,
  ): Promise<VersionRecord | undefined> {
    const [row] = await this.records().where(
      and(
        eq(basketVersions.basketId, basketId),
        eq(basketVersions.id, versionId),
      ),
    );
    return row;
  }

  /** Весь состав версии — для сравнения. */
  items(
    versionId: string,
    executor: DbExecutor = this.db,
  ): Promise<VersionItemRecord[]> {
    return this.itemsQuery(executor)
      .where(eq(basketItems.versionId, versionId))
      .orderBy(asc(basketItems.sortOrder), asc(basketItems.id));
  }

  async pageItems(
    versionId: string,
    search: string | undefined,
    limit: number,
    offset: number,
  ): Promise<{ rows: VersionItemRecord[]; total: number }> {
    const pattern = search === undefined ? null : containsPattern(search);
    const where = and(
      eq(basketItems.versionId, versionId),
      pattern === null
        ? undefined
        : or(ilike(skus.code, pattern), ilike(skus.name, pattern)),
    );
    const [rows, [total]] = await Promise.all([
      this.itemsQuery(this.db)
        .where(where)
        .orderBy(asc(basketItems.sortOrder), asc(basketItems.id))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ value: count() })
        .from(basketItems)
        .innerJoin(skus, eq(skus.id, basketItems.skuId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  private itemsQuery(executor: DbExecutor) {
    return executor
      .select({
        id: basketItems.id,
        sku_id: skus.id,
        sku_code: skus.code,
        sku_name: skus.name,
        skuArchived: sql<boolean>`${skus.archivedAt} is not null`,
        sortOrder: basketItems.sortOrder,
        our_price: basketItems.ourPrice,
        our_regular_price: basketItems.ourRegularPrice,
        our_promo_until: basketItems.ourPromoUntil,
        sales_volume: sql<number>`coalesce(${basketItemCommercials.salesQty}, 0)::float8`,
        purchase_price: sql<
          number | null
        >`${basketItemCommercials.purchasePrice}::float8`,
      })
      .from(basketItems)
      .innerJoin(skus, eq(skus.id, basketItems.skuId))
      .leftJoin(
        basketItemCommercials,
        eq(basketItemCommercials.basketItemId, basketItems.id),
      );
  }

  private records() {
    const itemsCount = this.db
      .select({ value: count() })
      .from(basketItems)
      .where(eq(basketItems.versionId, basketVersions.id));
    const volume = this.db
      .select({ value: sum(basketItemCommercials.salesQty) })
      .from(basketItemCommercials)
      .innerJoin(
        basketItems,
        eq(basketItems.id, basketItemCommercials.basketItemId),
      )
      .where(eq(basketItems.versionId, basketVersions.id));
    return this.db
      .select({
        version: basketVersions,
        itemsCount: sql<number>`(${itemsCount})::int`,
        salesVolumeTotal: sql<number>`coalesce((${volume}), 0)::float8`,
        createdByName: creator.fullName,
        activatedByName: activator.fullName,
        sourceFileName: importSessions.fileName,
        importId: importSessions.id,
      })
      .from(basketVersions)
      .leftJoin(creator, eq(creator.id, basketVersions.createdBy))
      .leftJoin(activator, eq(activator.id, basketVersions.activatedBy))
      .leftJoin(
        importSessions,
        eq(importSessions.resultVersionId, basketVersions.id),
      );
  }

  /** Действующие магазины Korzinka по кодам — для колонок цен в файле корзины (BE-2.17). */
  activeOurStores(): Promise<{ id: string; code: string; name: string }[]> {
    return this.db
      .select({ id: ourStores.id, code: ourStores.code, name: ourStores.name })
      .from(ourStores)
      .where(isNull(ourStores.archivedAt))
      .orderBy(asc(ourStores.code));
  }
}
