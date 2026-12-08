import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
import type { ProductGroup } from '../../common/enums';
import { containsPattern } from '../../common/utils/like-pattern';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { categories, skus } from '../../database/schema';

const CATEGORY_COLUMNS = {
  id: categories.id,
  sapCode: categories.sapCode,
  nameRu: categories.nameRu,
  nameUz: categories.nameUz,
  nameEn: categories.nameEn,
  productGroup: categories.productGroup,
  archivedAt: categories.archivedAt,
  createdAt: categories.createdAt,
  updatedAt: categories.updatedAt,
  // Внешняя ссылка — с именем таблицы: в запросе к одной таблице drizzle пишет колонки без него,
  // и `id` внутри подзапроса означал бы skus.id (счётчик всегда был 0).
  skuCount:
    sql<number>`(select count(*) from ${skus} where ${skus.categoryId} = ${categories}.id and ${skus.archivedAt} is null)`.mapWith(
      Number,
    ),
};

export interface CategoryRow {
  id: string;
  sapCode: string | null;
  nameRu: string;
  nameUz: string | null;
  nameEn: string | null;
  productGroup: ProductGroup | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  /** Действующие SKU в категории. */
  skuCount: number;
}

/** Категория для привязки SKU при загрузке справочника. */
export interface CategoryRef {
  id: string;
  sapCode: string | null;
  nameRu: string;
  archivedAt: Date | null;
}

const CATEGORY_REF_COLUMNS = {
  id: categories.id,
  sapCode: categories.sapCode,
  nameRu: categories.nameRu,
  archivedAt: categories.archivedAt,
};

/** Название без учёта регистра и лишних пробелов — как `categoryNameKey` в загрузке SKU. */
const NAME_KEY = sql<string>`lower(regexp_replace(btrim(${categories.nameRu}), '\\s+', ' ', 'g'))`;

export interface CategoryListFilter {
  search?: string;
  productGroup?: ProductGroup;
  ids?: readonly string[];
  archive: ArchiveFilter;
  limit: number;
  offset: number;
}

export interface CategoryValues {
  sapCode?: string | null;
  nameRu?: string;
  nameUz?: string | null;
  nameEn?: string | null;
  productGroup?: ProductGroup | null;
  updatedBy: string;
}

@Injectable()
export class CategoriesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: CategoryListFilter,
  ): Promise<{ rows: CategoryRow[]; total: number }> {
    const where = and(...this.conditions(filter));
    const [rows, [total]] = await Promise.all([
      this.db
        .select(CATEGORY_COLUMNS)
        .from(categories)
        .where(where)
        .orderBy(asc(categories.nameRu), asc(categories.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(categories).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async findById(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<CategoryRow | undefined> {
    const [row] = await executor
      .select(CATEGORY_COLUMNS)
      .from(categories)
      .where(eq(categories.id, id));
    return row;
  }

  /** Категории по кодам SAP (в том числе архивные) — для привязки SKU при загрузке. */
  findBySapCodes(sapCodes: readonly string[]): Promise<CategoryRef[]> {
    return sapCodes.length === 0
      ? Promise.resolve([])
      : this.db
          .select(CATEGORY_REF_COLUMNS)
          .from(categories)
          .where(inArray(categories.sapCode, [...sapCodes]));
  }

  /** Категории по ключам названия (`categoryNameKey`, в том числе архивные) — для загрузки SKU. */
  findByNameKeys(keys: readonly string[]): Promise<CategoryRef[]> {
    return keys.length === 0
      ? Promise.resolve([])
      : this.db
          .select(CATEGORY_REF_COLUMNS)
          .from(categories)
          .where(inArray(NAME_KEY, [...keys]));
  }

  /** Есть ли другая категория (в том числе архивная) с таким кодом SAP. */
  async isSapCodeTaken(sapCode: string, exceptId?: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.sapCode, sapCode),
          exceptId === undefined ? undefined : ne(categories.id, exceptId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async insert(
    values: CategoryValues & { nameRu: string },
    executor: DbExecutor,
  ): Promise<string> {
    const [row] = await executor
      .insert(categories)
      .values(values)
      .returning({ id: categories.id });
    if (!row) {
      throw new Error('Category insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: CategoryValues,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(categories).set(values).where(eq(categories.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(categories)
      .set({ archivedAt, updatedBy })
      .where(eq(categories.id, id));
  }

  /** Действующие SKU категории; строки не блокируются — проверка и архивация в одной транзакции. */
  async countActiveSkus(
    categoryId: string,
    executor: DbExecutor,
  ): Promise<number> {
    const [row] = await executor
      .select({ value: count() })
      .from(skus)
      .where(and(eq(skus.categoryId, categoryId), isNull(skus.archivedAt)));
    return row?.value ?? 0;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private conditions(filter: CategoryListFilter): (SQL | undefined)[] {
    const pattern =
      filter.search === undefined ? undefined : containsPattern(filter.search);
    return [
      filter.archive === ArchiveFilter.Active
        ? isNull(categories.archivedAt)
        : filter.archive === ArchiveFilter.Archived
          ? isNotNull(categories.archivedAt)
          : undefined,
      filter.ids === undefined
        ? undefined
        : inArray(categories.id, [...filter.ids]),
      filter.productGroup === undefined
        ? undefined
        : eq(categories.productGroup, filter.productGroup),
      pattern === undefined
        ? undefined
        : or(
            ilike(categories.nameRu, pattern),
            ilike(categories.nameUz, pattern),
            ilike(categories.nameEn, pattern),
            ilike(categories.sapCode, pattern),
          ),
    ];
  }
}
