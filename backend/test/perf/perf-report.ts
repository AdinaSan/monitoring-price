import type { ScenarioResult } from './perf-runner';
import type { PerfVolumes } from './perf-volumes';

/** Запросы медленнее этого порога (или с Seq Scan большой таблицы) попадают в отчёт с планом. */
const SLOW_QUERY_MS = 20;
const SQL_PREVIEW_LENGTH = 160;
/** Сколько самых медленных запросов сценария показать с планом в любом случае. */
const TOP_QUERIES = 3;

const ms = (value: number | null) => (value === null ? '—' : value.toFixed(1));

const oneLine = (sql: string) =>
  sql.replace(/\s+/g, ' ').slice(0, SQL_PREVIEW_LENGTH);

const verdict = (result: ScenarioResult) =>
  result.targetMs === null
    ? '—'
    : result.maxMs <= result.targetMs
      ? 'OK'
      : 'ПРЕВЫШЕНО';

function summaryRow(result: ScenarioResult): string {
  const timed = result.queries.filter((q) => q.executionMs !== null);
  const dbMs = timed.reduce((sum, q) => sum + (q.executionMs ?? 0), 0);
  const slowest = Math.max(0, ...timed.map((q) => q.executionMs ?? 0));
  const seq = [...new Set(result.queries.flatMap((q) => q.seqScans))];
  return `| ${result.key} | ${result.title} | ${ms(result.medianMs)} | ${ms(result.maxMs)} | ${ms(result.targetMs)} | ${verdict(result)} | ${String(result.queries.length)} | ${ms(dbMs)} | ${ms(slowest)} | ${seq.join(', ') || '—'} |`;
}

function details(result: ScenarioResult, allPlans: boolean): string[] {
  const slowest = new Set(
    [...result.queries]
      .sort((a, b) => (b.executionMs ?? 0) - (a.executionMs ?? 0))
      .slice(0, TOP_QUERIES),
  );
  const notable = result.queries.filter(
    (q) =>
      allPlans ||
      slowest.has(q) ||
      (q.executionMs ?? 0) >= SLOW_QUERY_MS ||
      q.seqScans.length > 0,
  );
  if (notable.length === 0) return [];
  return [
    `### ${result.key}`,
    '',
    ...notable.flatMap((q) => [
      `- ${ms(q.executionMs)} мс, Seq Scan: ${q.seqScans.join(', ') || '—'} — \`${oneLine(q.sql)}\``,
      '',
      '```',
      q.plan,
      '```',
      '',
    ]),
  ];
}

/** Отчёт в Markdown: сводная таблица и планы медленных запросов (`allPlans` — всех). */
export function perfReport(
  results: readonly ScenarioResult[],
  volumes: PerfVolumes,
  tableSizes: Readonly<Record<string, number>>,
  allPlans = false,
  engine = 'PGlite',
): string {
  const sizes = Object.entries(tableSizes)
    .map(([table, rows]) => `${table}: ${String(rows)}`)
    .join(', ');
  return [
    `# Профилирование запросов (${engine})`,
    '',
    `Объёмы: ${JSON.stringify(volumes)}`,
    '',
    `Строк в таблицах: ${sizes}`,
    '',
    '| Сценарий | Что | Медиана, мс | Макс, мс | Цель, мс | Итог | SQL | Σ БД, мс | Самый медленный, мс | Seq Scan больших таблиц |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...results.map(summaryRow),
    '',
    `## Планы: ${String(TOP_QUERIES)} самых медленных запроса сценария, а также от ${String(SLOW_QUERY_MS)} мс или с Seq Scan`,
    '',
    ...results.flatMap((result) => details(result, allPlans)),
  ].join('\n');
}
