import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
import type {
  PackUnit,
  ProductGroup,
  SkuSet,
  SkuSource,
} from '../../common/enums';
import { containsPattern } from '../../common/utils/like-pattern';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketItems,
  basketVersions,
  baskets,
  categories,
  skus,
} from '../../database/schema';
import { BasketVersionStatus } from '../../common/enums';
import {
  type SkuSetFilter,
  SkuSortField,
  SortOrder,
} from './dto/sku-requests.dto';
import { skuSetCondition } from './sku-set.condition';

export interface SkuRow {
  id: string;
  code: string;
  source: SkuSource;
  name: string;
  categoryId: string | null;
  categorySapCode: string | null;
  categoryNameRu: string | null;
  categoryGroup: ProductGroup | null;
  brand: string | null;
  packQty: number | null;
  packUnit: PackUnit | null;
  spec: string | null;
  ean: string | null;
  kmNumber: number | null;
  sets: SkuSet[];
  basketsCount: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Записываемые поля SKU. */
export interface SkuValues {
  name: string;
  categoryId: string | null;
  brand: string | null;
  packQty: number | null;
  packUnit: PackUnit | null;
  spec: string | null;
  ean: string | null;
  kmNumber: number | null;
  sets: SkuSet[];
}

export interface NewSku extends SkuValues {
  code: string;
  source: SkuSource;
}

export interface SkuListFilter {
  search?: string;
  categoryId?: string;
  productGroup?: ProductGroup;
  source?: SkuSource;
  set?: SkuSetFilter;
  hasEan?: boolean;
  inBaskets?: boolean;
  ids?: readonly string[];
  archive: ArchiveFilter;
  sort: SkuSortField;
  order: SortOrder;
  limit: number;
  offset: number;
}

/** Сколько действующих (не архивных) корзин содержат SKU в своей активной версии. */
const BASKETS_COUNT = sql<number>`(select count(*)::int from ${basketItems} inner join ${basketVersions} on ${basketVersions.id} = ${basketItems.versionId} inner join ${baskets} on ${baskets.id} = ${basketVersions.basketId} where ${basketItems.skuId} = ${skus.id} and ${basketVersions.status} = ${BasketVersionStatus.Active} and ${baskets.archivedAt} is null)`;

const SKU_COLUMNS = {
  id: skus.id,
  code: skus.code,
  source: skus.source,
  name: skus.name,
  categoryId: skus.categoryId,
  categorySapCode: categories.sapCode,
  categoryNameRu: categories.nameRu,
  categoryGroup: categories.productGroup,
  brand: skus.brand,
  packQty: skus.packQty,
  packUnit: skus.packUnit,
  spec: skus.spec,
  ean: skus.ean,
  kmNumber: skus.kmNumber,
  sets: skus.sets,
  basketsCount: BASKETS_COUNT,
  archivedAt: skus.archivedAt,
  createdAt: skus.createdAt,
  updatedAt: skus.updatedAt,
};

const SORT_COLUMNS = {
  [SkuSortField.Name]: skus.name,
  [SkuSortField.Code]: skus.code,
  [SkuSortField.CreatedAt]: skus.createdAt,
  [SkuSortField.UpdatedAt]: skus.updatedAt,
};

@Injectable()
export class SkusRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: SkuListFilter,
  ): Promise<{ rows: SkuRow[]; total: number }> {
    const where = and(...this.conditions(filter));
    const direction = filter.order === SortOrder.Desc ? desc : asc;
    const [rows, [total]] = await Promise.all([
      this.db
        .select(SKU_COLUMNS)
        .from(skus)
        .leftJoin(categories, eq(categories.id, skus.categoryId))
        .where(where)
        .orderBy(direction(SORT_COLUMNS[filter.sort]), asc(skus.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(skus)
        .leftJoin(categories, eq(categories.id, skus.categoryId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async findById(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<SkuRow | undefined> {
    const [row] = await executor
      .select(SKU_COLUMNS)
      .from(skus)
      .leftJoin(categories, eq(categories.id, skus.categoryId))
      .where(eq(skus.id, id));
    return row;
  }

  findByCodes(
    codes: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<SkuRow[]> {
    return codes.length === 0
      ? Promise.resolve([])
      : executor
          .select(SKU_COLUMNS)
          .from(skus)
          .leftJoin(categories, eq(categories.id, skus.categoryId))
          .where(inArray(skus.code, [...codes]));
  }

  /** Следующий номер ручного кода из последовательности `sku_manual_code_seq`. */
  async nextManualNumber(executor: DbExecutor): Promise<number> {
    const result = await executor.execute<{ value: string | number }>(
      sql`select nextval('sku_manual_code_seq') as value`,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('sku_manual_code_seq returned no value');
    }
    return Number(row.value);
  }

  async insert(values: NewSku[], executor: DbExecutor): Promise<string[]> {
    if (values.length === 0) {
      return [];
    }
    const rows = await executor
      .insert(skus)
      .values(values)
      .returning({ id: skus.id });
    return rows.map((row) => row.id);
  }

  async update(
    id: string,
    values: SkuValues,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(skus)
      .set({ ...values, updatedBy })
      .where(eq(skus.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(skus)
      .set({ archivedAt, updatedBy })
      .where(eq(skus.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private conditions(filter: SkuListFilter): (SQL | undefined)[] {
    const pattern =
      filter.search === undefined ? undefined : containsPattern(filter.search);
    return [
      filter.archive === ArchiveFilter.Active
        ? isNull(skus.archivedAt)
        : filter.archive === ArchiveFilter.Archived
          ? isNotNull(skus.archivedAt)
          : undefined,
      filter.categoryId === undefined
        ? undefined
        : eq(skus.categoryId, filter.categoryId),
      filter.productGroup === undefined
        ? undefined
        : eq(categories.productGroup, filter.productGroup),
      filter.source === undefined ? undefined : eq(skus.source, filter.source),
      filter.set === undefined ? undefined : skuSetCondition(filter.set),
      filter.hasEan === undefined
        ? undefined
        : filter.hasEan
          ? isNotNull(skus.ean)
          : isNull(skus.ean),
      filter.ids === undefined ? undefined : inArray(skus.id, [...filter.ids]),
      filter.inBaskets === undefined
        ? undefined
        : filter.inBaskets
          ? sql`${BASKETS_COUNT} > 0`
          : sql`${BASKETS_COUNT} = 0`,
      pattern === undefined
        ? undefined
        : or(
            ilike(skus.name, pattern),
            ilike(skus.code, pattern),
            ilike(skus.ean, pattern),
          ),
    ];
  }
}
