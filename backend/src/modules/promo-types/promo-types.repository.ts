import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, isNotNull, isNull, max, type SQL } from 'drizzle-orm';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
import type { PromoIndexRule, PromoInputField } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { promoTypes, taskRows } from '../../database/schema';

export type PromoTypeRow = typeof promoTypes.$inferSelect;

/** Записываемые поля типа промо. */
export interface PromoTypeValues {
  nameRu: string;
  nameUz: string;
  nameEn: string;
  indexRule: PromoIndexRule;
  paidQty: number | null;
  freeQty: number | null;
  inputFields: PromoInputField[];
  isVisible: boolean;
}

@Injectable()
export class PromoTypesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  list(archive: ArchiveFilter): Promise<PromoTypeRow[]> {
    const condition: SQL | undefined =
      archive === ArchiveFilter.Active
        ? isNull(promoTypes.archivedAt)
        : archive === ArchiveFilter.Archived
          ? isNotNull(promoTypes.archivedAt)
          : undefined;
    return this.db
      .select()
      .from(promoTypes)
      .where(condition)
      .orderBy(asc(promoTypes.sortOrder), asc(promoTypes.nameRu));
  }

  async findById(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<PromoTypeRow | undefined> {
    const [row] = await executor
      .select()
      .from(promoTypes)
      .where(eq(promoTypes.id, id));
    return row;
  }

  async isCodeTaken(code: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: promoTypes.id })
      .from(promoTypes)
      .where(eq(promoTypes.code, code))
      .limit(1);
    return row !== undefined;
  }

  /** Id действующих типов — для проверки состава при смене порядка. */
  async activeIds(executor: DbExecutor): Promise<string[]> {
    const rows = await executor
      .select({ id: promoTypes.id })
      .from(promoTypes)
      .where(isNull(promoTypes.archivedAt))
      .for('update');
    return rows.map((row) => row.id);
  }

  async maxSortOrder(executor: DbExecutor): Promise<number> {
    const [row] = await executor
      .select({ value: max(promoTypes.sortOrder) })
      .from(promoTypes);
    return row?.value ?? -1;
  }

  async insert(
    values: PromoTypeValues & { code: string; sortOrder: number },
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<string> {
    const [row] = await executor
      .insert(promoTypes)
      .values({ ...values, updatedBy })
      .returning({ id: promoTypes.id });
    if (!row) {
      throw new Error('Promo type insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: PromoTypeValues,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(promoTypes)
      .set({ ...values, updatedBy })
      .where(eq(promoTypes.id, id));
  }

  async setSortOrder(
    id: string,
    sortOrder: number,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(promoTypes)
      .set({ sortOrder })
      .where(eq(promoTypes.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(promoTypes)
      .set({ archivedAt, updatedBy })
      .where(eq(promoTypes.id, id));
  }

  async remove(id: string, executor: DbExecutor): Promise<void> {
    await executor.delete(promoTypes).where(eq(promoTypes.id, id));
  }

  /**
   * Использован ли тип в строках заданий (тогда удалять нельзя — только архив). Одна строка
   * по частичному индексу `task_rows_promo_type_idx` — без подсчёта всех строк типа.
   */
  async isUsed(id: string, executor: DbExecutor): Promise<boolean> {
    const rows = await executor
      .select({ id: taskRows.id })
      .from(taskRows)
      .where(eq(taskRows.promoTypeId, id))
      .limit(1);
    return rows.length > 0;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
