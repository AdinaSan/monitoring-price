import type { TestSqlClient } from '../../src/database/testing/pglite-database';
import type { Logger } from 'drizzle-orm/logger';
import { z } from 'zod';

export interface RecordedQuery {
  sql: string;
  params: unknown[];
}

/** Журнал SQL Drizzle: пишет запросы только между `start()` и `stop()`. */
export class QueryRecorder implements Logger {
  private recording = false;
  private queries: RecordedQuery[] = [];

  logQuery(query: string, params: unknown[]): void {
    if (this.recording) this.queries.push({ sql: query, params });
  }

  start(): void {
    this.queries = [];
    this.recording = true;
  }

  stop(): RecordedQuery[] {
    this.recording = false;
    return this.queries;
  }
}

export interface ExplainedQuery {
  sql: string;
  /** Время выполнения по EXPLAIN ANALYZE, мс; null — запрос не удалось повторить. */
  executionMs: number | null;
  planningMs: number | null;
  /** Последовательные чтения таблиц из `bigTables` (кандидаты на индекс). */
  seqScans: string[];
  plan: string;
}

const EXECUTION_TIME = /Execution Time: ([\d.]+) ms/;
const PLANNING_TIME = /Planning Time: ([\d.]+) ms/;
const SEQ_SCAN = /Seq Scan on (\w+)/g;
const SKIPPED_PREFIXES = [
  'begin',
  'commit',
  'rollback',
  'savepoint',
  'release',
];

const asNumber = (match: RegExpExecArray | null): number | null =>
  match?.[1] === undefined ? null : Number(match[1]);

const PlanRowsSchema = z.array(z.object({ 'QUERY PLAN': z.string() }));

/**
 * `EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)` записанного запроса внутри транзакции с откатом —
 * без замера каждого узла (в PGlite он раздувает время в разы), итог «Execution Time» честный.
 * Изменения (UPDATE, INSERT) не остаются в БД. Запрос, который нельзя повторить (уникальный
 * ключ уже занят и т.п.), возвращается без времени — с текстом ошибки вместо плана.
 */
export async function explain(
  client: TestSqlClient,
  query: RecordedQuery,
  bigTables: ReadonlySet<string>,
): Promise<ExplainedQuery | null> {
  const head = query.sql.trimStart().toLowerCase();
  if (SKIPPED_PREFIXES.some((prefix) => head.startsWith(prefix))) return null;
  await client.query('begin');
  try {
    const result = await client.query(
      `explain (analyze, buffers, timing off) ${query.sql}`,
      query.params,
    );
    const plan = PlanRowsSchema.parse(result.rows)
      .map((row) => row['QUERY PLAN'])
      .join('\n');
    const seqScans = [...plan.matchAll(SEQ_SCAN)]
      .map((match) => match[1] ?? '')
      .filter((table) => bigTables.has(table));
    return {
      sql: query.sql,
      executionMs: asNumber(EXECUTION_TIME.exec(plan)),
      planningMs: asNumber(PLANNING_TIME.exec(plan)),
      seqScans: [...new Set(seqScans)],
      plan,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      sql: query.sql,
      executionMs: null,
      planningMs: null,
      seqScans: [],
      plan: `not repeatable: ${message}`,
    };
  } finally {
    await client.query('rollback');
  }
}
