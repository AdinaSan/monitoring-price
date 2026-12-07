import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, lte, type SQL } from 'drizzle-orm';
import { ImportStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { importSessionRows, importSessions } from '../../database/schema';
import { ImportRowFilter } from './dto/import-session.dto';
import { IMPORT_ROWS_CHUNK_SIZE } from './imports.constants';

export type ImportSessionRecord = typeof importSessions.$inferSelect;
export type ImportSessionInsert = Pick<
  typeof importSessions.$inferInsert,
  | 'kind'
  | 'basketId'
  | 'baseVersionId'
  | 'fileName'
  | 'fileSize'
  | 'sheetName'
  | 'summary'
  | 'details'
  | 'createdBy'
  | 'updatedBy'
  | 'expiresAt'
>;
export type ImportSessionPatch = Partial<
  Pick<
    ImportSessionRecord,
    | 'status'
    | 'result'
    | 'resultVersionId'
    | 'appliedAt'
    | 'appliedBy'
    | 'discardedAt'
    | 'updatedBy'
  >
>;
export type ImportRowRecord = typeof importSessionRows.$inferSelect;
export type ImportRowInsert = Omit<
  typeof importSessionRows.$inferInsert,
  'sessionId'
>;

/** Сессии загрузки xlsx и строки их отчётов (BE-2.04, BE-2.05). */
@Injectable()
export class ImportSessionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async insert(
    session: ImportSessionInsert,
    rows: readonly ImportRowInsert[],
  ): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(importSessions)
        .values(session)
        .returning({ id: importSessions.id });
      if (created === undefined) {
        throw new Error('Import session insert returned no row');
      }
      for (
        let start = 0;
        start < rows.length;
        start += IMPORT_ROWS_CHUNK_SIZE
      ) {
        await tx
          .insert(importSessionRows)
          .values(
            rows
              .slice(start, start + IMPORT_ROWS_CHUNK_SIZE)
              .map((row) => ({ ...row, sessionId: created.id })),
          );
      }
      return created.id;
    });
  }

  async find(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<ImportSessionRecord | undefined> {
    const [row] = await executor
      .select()
      .from(importSessions)
      .where(eq(importSessions.id, id));
    return row;
  }

  /** Сессия с блокировкой строки до конца транзакции: применение не идёт дважды параллельно. */
  async lock(
    tx: DbExecutor,
    id: string,
  ): Promise<ImportSessionRecord | undefined> {
    const [row] = await tx
      .select()
      .from(importSessions)
      .where(eq(importSessions.id, id))
      .for('update');
    return row;
  }

  async update(
    executor: DbExecutor,
    id: string,
    patch: ImportSessionPatch,
  ): Promise<void> {
    await executor
      .update(importSessions)
      .set(patch)
      .where(eq(importSessions.id, id));
  }

  async pageRows(
    sessionId: string,
    filter: ImportRowFilter,
    limit: number,
    offset: number,
  ): Promise<{ rows: ImportRowRecord[]; total: number }> {
    const where = and(
      eq(importSessionRows.sessionId, sessionId),
      this.filterCondition(filter),
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select()
        .from(importSessionRows)
        .where(where)
        .orderBy(asc(importSessionRows.rowNumber))
        .limit(limit)
        .offset(offset),
      this.db.select({ value: count() }).from(importSessionRows).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  allRows(
    sessionId: string,
    executor: DbExecutor = this.db,
  ): Promise<ImportRowRecord[]> {
    return executor
      .select()
      .from(importSessionRows)
      .where(eq(importSessionRows.sessionId, sessionId))
      .orderBy(asc(importSessionRows.rowNumber));
  }

  async deleteRows(executor: DbExecutor, sessionId: string): Promise<void> {
    await executor
      .delete(importSessionRows)
      .where(eq(importSessionRows.sessionId, sessionId));
  }

  /**
   * Уборка по сроку: непримененные просроченные сессии → `expired`; отчёты по строкам
   * всех сессий старше срока удаляются (итог и сводка сессии остаются).
   */
  async purgeOverdue(now: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(importSessions)
        .set({ status: ImportStatus.Expired })
        .where(
          and(
            eq(importSessions.status, ImportStatus.Draft),
            lte(importSessions.expiresAt, now),
          ),
        );
      const overdue = tx
        .select({ id: importSessions.id })
        .from(importSessions)
        .where(lte(importSessions.expiresAt, now));
      await tx
        .delete(importSessionRows)
        .where(inArray(importSessionRows.sessionId, overdue));
    });
  }

  private filterCondition(filter: ImportRowFilter): SQL | undefined {
    switch (filter) {
      case ImportRowFilter.Errors:
        return eq(importSessionRows.hasErrors, true);
      case ImportRowFilter.Warnings:
        return eq(importSessionRows.hasWarnings, true);
      case ImportRowFilter.All:
        return undefined;
    }
  }
}
