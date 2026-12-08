import type { TestSqlClient } from '../../src/database/testing/pglite-database';
import type { PerfScenario } from './perf-scenarios';
import {
  type ExplainedQuery,
  explain,
  type QueryRecorder,
} from './query-recorder';

export interface ScenarioResult {
  key: string;
  title: string;
  targetMs: number | null;
  /** Время ответа по повторам, мс (первый — «холодный»). */
  timingsMs: number[];
  medianMs: number;
  maxMs: number;
  /** Запросы последнего повтора с планами. */
  queries: ExplainedQuery[];
}

/** Таблицы, размер которых растёт с историей; в отчёте — число строк в каждой. */
export const PROFILED_TABLES: readonly string[] = [
  'task_rows',
  'row_events',
  'photos',
  'row_photos',
  'task_locks',
  'tasks',
  'skus',
];
/** От стольких строк последовательное чтение таблицы — сигнал о недостающем индексе. */
export const BIG_TABLE_ROWS = 10_000;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
    : (sorted[mid] ?? 0);
};

/**
 * Прогон сценария: `iterations` повторов с замером времени ответа; SQL последнего повтора
 * записывается и каждый запрос повторяется через EXPLAIN (ANALYZE, BUFFERS) с откатом.
 */
export async function runScenario(
  scenario: PerfScenario,
  iterations: number,
  recorder: QueryRecorder,
  client: TestSqlClient,
  bigTables: ReadonlySet<string>,
): Promise<ScenarioResult> {
  const count = scenario.iterations ?? iterations;
  const timingsMs: number[] = [];
  let recorded: ReturnType<QueryRecorder['stop']> = [];
  for (let i = 0; i < count; i++) {
    await scenario.prepare?.(i);
    const last = i === count - 1;
    if (last) recorder.start();
    const started = performance.now();
    await scenario.run(i);
    timingsMs.push(performance.now() - started);
    if (last) recorded = recorder.stop();
    await scenario.cleanup?.(i);
  }
  const queries: ExplainedQuery[] = [];
  for (const query of recorded) {
    const explained = await explain(client, query, bigTables);
    if (explained !== null) queries.push(explained);
  }
  return {
    key: scenario.key,
    title: scenario.title,
    targetMs: scenario.targetMs,
    timingsMs,
    medianMs: median(timingsMs),
    maxMs: Math.max(...timingsMs),
    queries,
  };
}
