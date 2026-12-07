import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MarketStatus, RowStatus } from './collection.enums';

/**
 * Значения статусов в backend должны совпадать с `@pm/i18n` (они же — ключи переводов).
 * Пакет нельзя импортировать в backend напрямую: он рассчитан на bundler-резолв (JSON без
 * import attributes, импорты без расширений) и ломает `tsc` с module=nodenext. Поэтому
 * сверяем исходник shared/i18n/src/statuses.ts как текст.
 */
const STATUSES_SOURCE = resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'shared',
  'i18n',
  'src',
  'statuses.ts',
);

/** Значения `KEY: "value"` внутри `export const <name> = { … }`. */
function sharedConstValues(source: string, constName: string): string[] {
  const block = new RegExp(
    `export const ${constName} = \\{([\\s\\S]*?)\\}`,
  ).exec(source);
  const body = block?.[1] ?? '';
  return [...body.matchAll(/^\s*[A-Z_]+:\s*["']([a-z_]+)["']/gm)].map(
    (match) => match[1] ?? '',
  );
}

/**
 * Значения, которые backend уже хранит, а `@pm/i18n` ещё не знает (shared правит координатор).
 * Пока значения нет в shared, оно не сравнивается; как только его добавят — сверяется
 * наравне с остальными (в конце списка, в том же порядке).
 * TODO(BE-2.14): `market_status.not_collected` («Не собрано», Q-08) — добавить в MARKET_STATUS и словари.
 */
const PENDING_IN_SHARED: ReadonlySet<string> = new Set([
  MarketStatus.NotCollected,
]);

describe('status enums parity with @pm/i18n', () => {
  const source = readFileSync(STATUSES_SOURCE, 'utf8');

  it.each([
    ['ROW_STATUS', Object.values(RowStatus)],
    ['MARKET_STATUS', Object.values(MarketStatus)],
  ])('%s has the same values in the same order', (constName, backend) => {
    const shared = sharedConstValues(source, constName);
    const expected = backend.filter(
      (value) => shared.includes(value) || !PENDING_IN_SHARED.has(value),
    );
    expect(shared).toEqual(expected);
  });
});
