import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ChainKind, ImportRowAction } from '../../../common/enums';
import { ExcelXlsxReader } from '../../../common/xlsx/excel-xlsx.reader';
import { BasketImportColumn } from '../../basket-versions/import/basket-import.columns';
import { readImportTable } from '../../imports/columns/import-table';
import { indexItems } from '../../indexes/domain/index-items';
import { STANDARD_METRICS } from '../../metrics/defaults/standard-metrics';
import { compileFormula } from '../../metrics/formula';
import { SliceDimension } from '../../pi/domain/metric-slices';
import { HISTORY_COLUMNS } from '../history-import.constants';
import { competitorBlocks, matchBlocks } from './competitor-blocks';
import { historyPiRow } from './history-pi-rows';
import { mapHistoryRows } from './history-row.mapper';

/**
 * Эталон отдела ценообразования (`docs/Эталон файла мониторинга upd.xlsx`), загруженный как
 * прошлая волна, даёт тот же PI, что записан в файле: Havas 0,98947, Baraka 0,95040 (BE-11.04).
 */
const REFERENCE = join(
  __dirname,
  '../../../../../docs/Эталон файла мониторинга upd.xlsx',
);
const EXCEL_PI = { havas: 0.989466764514, baraka: 0.950396476103 };
const DIGITS = 9;

const formula = (code: string) =>
  compileFormula(
    STANDARD_METRICS.find((metric) => metric.code === code)?.formula ?? '',
  );

describe('past wave from the reference upd.xlsx (BE-11.04)', () => {
  it('PI per competitor matches the file', async () => {
    const sheets = await new ExcelXlsxReader().read(readFileSync(REFERENCE));
    const table = readImportTable(sheets, HISTORY_COLUMNS);
    const { matched, unknown } = matchBlocks(competitorBlocks(table, sheets), [
      { id: 'havas', name: 'Havas' },
      { id: 'baraka', name: 'Baraka' },
    ]);
    expect(unknown).toEqual([]);
    const codes = table.rows.map((row) =>
      String(row.cells.get(BasketImportColumn.SapCode)).trim(),
    );
    const rows = mapHistoryRows(
      table,
      matched,
      new Map(codes.map((code) => [code, code])),
    );
    expect(rows.every((row) => row.action === ImportRowAction.Create)).toBe(
      true,
    );
    const piRows = rows.flatMap(({ values }) =>
      values.prices.map((price) =>
        historyPiRow({
          historyWaveId: 'w',
          regionId: 'tashkent',
          chainId: price.chain_id,
          chainKind: ChainKind.Chain,
          skuId: values.sku_id ?? '',
          categoryId: null,
          kmNumber: null,
          ourPrice: values.our_price,
          salesQty: values.sales_volume ?? 0,
          competitorPrice: price.price,
        }),
      ),
    );
    const items = indexItems(piRows, [SliceDimension.Chain], {
      pi: formula('pi'),
      analogShare: formula('analog_share'),
    });
    const pi = (chainId: string) =>
      items.find((item) => item.chainId === chainId)?.pi;
    expect(pi('havas')).toBeCloseTo(EXCEL_PI.havas, DIGITS);
    expect(pi('baraka')).toBeCloseTo(EXCEL_PI.baraka, DIGITS);
    expect(items.find((item) => item.chainId === 'havas')).toMatchObject({
      found: 60,
      total: 101,
    });
  });
});
