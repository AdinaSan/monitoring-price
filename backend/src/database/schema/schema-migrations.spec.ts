import { is } from 'drizzle-orm';
import { toSnakeCase } from 'drizzle-orm/casing';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { MarketStatus, RowStatus } from '../../common/enums';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../testing/pglite-database';
import * as schema from './index';

/** PGlite стартует и применяет миграции за 1–3 с; запас на медленный CI. */
const PGLITE_TIMEOUT_MS = 60_000;

interface ColumnRow {
  table_name: string;
  column_name: string;
}

/** Колонки каждой таблицы схемы Drizzle в именах БД (snake_case). */
function schemaColumns(): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const value of Object.values(schema)) {
    if (!is(value, PgTable)) {
      continue;
    }
    const config = getTableConfig(value);
    const names = config.columns.map((column) =>
      column.keyAsName ? toSnakeCase(column.name) : column.name,
    );
    result.set(config.name, names.sort());
  }
  return result;
}

describe('schema migrations (PGlite)', () => {
  let database: MigratedTestDatabase;

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
  }, PGLITE_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  it('creates exactly the tables and columns declared in the Drizzle schema', async () => {
    const { rows } = await database.client.query<ColumnRow>(
      `select table_name, column_name from information_schema.columns
       where table_schema = 'public' order by table_name, column_name`,
    );
    const actual = new Map<string, string[]>();
    for (const row of rows) {
      actual.set(row.table_name, [
        ...(actual.get(row.table_name) ?? []),
        row.column_name,
      ]);
    }

    expect(actual).toEqual(schemaColumns());
  });

  it.each([
    ['row_status', Object.values(RowStatus)],
    ['market_status', Object.values(MarketStatus)],
  ])('enum %s matches the backend enum', async (enumName, expected) => {
    const { rows } = await database.client.query<{ value: string }>(
      `select unnest(enum_range(null::${enumName}))::text as value`,
    );

    expect(rows.map((row) => row.value)).toEqual(expected);
  });

  it('generates UUID v7 primary keys by default', async () => {
    const { rows } = await database.client.query<{ version: number }>(
      `insert into regions (code, name_ru, name_uz, name_en)
       values ('UZ-V7', 'Тест', 'Test', 'Test')
       returning uuid_extract_version(id) as version`,
    );

    expect(rows[0]?.version).toBe(7);
  });
});
