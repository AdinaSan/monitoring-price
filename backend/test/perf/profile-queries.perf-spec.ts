import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { addMs, MS_PER_HOUR } from '../../src/common/time/clock';
import { createMigratedTestDatabase } from '../../src/database/testing/pglite-database';
import { createPostgresTestDatabase } from './postgres-database';
import { createDbTestApp, type DbTestApp } from '../utils/create-db-test-app';
import { resolvePerfIds } from './perf-ids';
import {
  BIG_TABLE_ROWS,
  PROFILED_TABLES,
  runScenario,
  type ScenarioResult,
} from './perf-runner';
import { perfReport } from './perf-report';
import { type PerfIds, perfScenarios } from './perf-scenarios';
import { perfExtraScenarios } from './perf-scenarios-extra';
import { seedPerfCatalog } from './perf-seed-catalog';
import { CURRENT_WAVE_START, seedPerfWaves } from './perf-seed-waves';
import { PERF_TARGETS } from './perf-targets';
import { perfVolumes } from './perf-volumes';
import { QueryRecorder } from './query-recorder';

/** Часы приложения: 4 ч после старта текущей волны — блокировки «в работе» ещё активны. */
const CLOCK_OFFSET_MS = 4 * MS_PER_HOUR;
const SEED_TIMEOUT_MS = 30 * 60_000;
const REPORT_PATH =
  process.env.PERF_REPORT ?? join(tmpdir(), 'korzinka-perf-report.md');
/** Настройки сессии PostgreSQL для эксперимента: `PERF_PG_SETTINGS="random_page_cost=1.1"`. */
const PG_SETTING = /^(\w+)=([\w.]+)$/;

function pgSettings(): string[] {
  const raw = process.env.PERF_PG_SETTINGS ?? '';
  return raw
    .split(';')
    .filter((item) => item.trim() !== '')
    .map((item) => {
      const match = PG_SETTING.exec(item.trim());
      if (match === null) throw new Error(`PERF_PG_SETTINGS: bad «${item}»`);
      return `set ${match[1] ?? ''} = '${match[2] ?? ''}'`;
    });
}

/**
 * Профилирование горячих запросов (BE-6.03): засевает PGlite объёмами ТЗ §12, гоняет сценарии
 * Mini App и админки через HTTP, повторяет их SQL через EXPLAIN (ANALYZE, BUFFERS) и пишет
 * отчёт в Markdown (`PERF_REPORT`, по умолчанию — во временную папку). Запуск:
 * `bun run perf:profile`. Не входит в `test:e2e` — это замер, а не проверка.
 */
const CountRowsSchema = z.array(z.object({ n: z.number() }));

describe('Query profiling (BE-6.03, CMN-6.05)', () => {
  const volumes = perfVolumes();
  const recorder = new QueryRecorder();
  let ctx: DbTestApp;
  let ids: PerfIds;

  const tableSizes = async () => {
    const sizes: Record<string, number> = {};
    for (const table of PROFILED_TABLES) {
      const result = await ctx.database.client.query(
        `select count(*)::int as n from ${table}`,
      );
      sizes[table] = CountRowsSchema.parse(result.rows)[0]?.n ?? 0;
    }
    return sizes;
  };

  beforeAll(async () => {
    // Настоящий PostgreSQL: `PERF_DATABASE_URL=postgres://…/<имя>_perf` (CMN-6.05); иначе PGlite.
    const url = process.env.PERF_DATABASE_URL;
    ctx = await createDbTestApp(
      url === undefined || url === ''
        ? await createMigratedTestDatabase(recorder)
        : await createPostgresTestDatabase(url, recorder),
    );
    ctx.clock.set(addMs(CURRENT_WAVE_START, CLOCK_OFFSET_MS));
    const { regions, users } = ctx.fixtures;
    const catalog = await seedPerfCatalog(
      ctx.database.db,
      [regions.tashkent, regions.samarkand],
      volumes,
    );
    const waves = await seedPerfWaves(
      ctx.database.db,
      catalog,
      volumes,
      users.superadmin,
    );
    ids = await resolvePerfIds(ctx, catalog, waves);
    await ctx.database.db.execute(sql`analyze`);
    for (const setting of pgSettings()) await ctx.database.client.exec(setting);
    // Проба индекса до миграции: `PERF_SETUP_SQL=/path/to/try.sql` (create index …; analyze).
    const setupSql = process.env.PERF_SETUP_SQL;
    if (setupSql !== undefined && setupSql !== '') {
      await ctx.database.client.exec(readFileSync(setupSql, 'utf8'));
    }
  }, SEED_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it(
    'runs the hot scenarios and writes the report',
    async () => {
      const sizes = await tableSizes();
      const bigTables = new Set(
        Object.keys(sizes).filter(
          (table) => (sizes[table] ?? 0) >= BIG_TABLE_ROWS,
        ),
      );
      const results: ScenarioResult[] = [];
      const scenarios = [
        ...perfScenarios(ctx.app, ids, PERF_TARGETS),
        ...perfExtraScenarios(ctx.app, ids, PERF_TARGETS, volumes.operators),
      ];
      for (const scenario of scenarios) {
        results.push(
          await runScenario(
            scenario,
            volumes.iterations,
            recorder,
            ctx.database.client,
            bigTables,
          ),
        );
      }
      const report = perfReport(
        results,
        volumes,
        sizes,
        process.env.PERF_PLANS === 'all',
        process.env.PERF_DATABASE_URL ? 'PostgreSQL' : 'PGlite',
      );
      writeFileSync(REPORT_PATH, report);
      process.stdout.write(`\nPerf report: ${REPORT_PATH}\n`);
      expect(results.every((result) => result.timingsMs.length > 0)).toBe(true);
    },
    SEED_TIMEOUT_MS,
  );
});
