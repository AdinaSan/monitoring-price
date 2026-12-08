import { Test } from '@nestjs/testing';
import { FakeClock } from '../../../common/testing/fake-clock';
import { Clock } from '../../../common/time/clock';
import { ExcelXlsxReader } from '../../../common/xlsx/excel-xlsx.reader';
import { ExcelXlsxWriter } from '../../../common/xlsx/excel-xlsx.writer';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import {
  XlsxFileFailure,
  type XlsxSheet,
} from '../../../common/xlsx/xlsx.types';
import { readImportTable } from '../../imports/columns/import-table';
import { TEMPLATE_SHEETS } from '../../imports/template/import-template';
import { BasketVersionsRepository } from '../basket-versions.repository';
import { resolveSalesPeriod } from './basket-file-issues';
import { BASKET_IMPORT_COLUMNS } from './basket-import.columns';
import { SalesPeriodSource } from './basket-import.kind';
import { BASKET_TEMPLATE_SHEETS } from './basket-import-template';
import { BasketImportTemplateService } from './basket-import-template.service';
import { checkBasketRows } from './basket-row.checks';
import { mapBasketRow } from './basket-row.mapper';
import { detectStorePriceColumns } from './store-price-columns';

const NOW = new Date('2026-12-08T09:00:00Z');
const TODAY = '2026-12-08';
const STORE = { id: 'store-1', code: 'K097', name: 'Korzinka Chilonzor' };

async function template(): Promise<XlsxSheet[]> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      BasketImportTemplateService,
      { provide: XlsxWriter, useClass: ExcelXlsxWriter },
      { provide: Clock, useValue: new FakeClock(NOW) },
      {
        provide: BasketVersionsRepository,
        useValue: { activeOurStores: () => Promise.resolve([STORE]) },
      },
    ],
  }).compile();
  const file = await moduleRef.get(BasketImportTemplateService).build();
  return new ExcelXlsxReader().read(file);
}

/** Ошибка, с которой упал вызов; null — не упал. */
function rejection(run: () => unknown): unknown {
  try {
    run();
    return null;
  } catch (error: unknown) {
    return error;
  }
}

const sheet = (sheets: readonly XlsxSheet[], name: string): XlsxSheet => {
  const found = sheets.find((item) => item.name === name);
  if (found === undefined) throw new Error(`no sheet ${name}`);
  return found;
};

describe('basket version template is accepted by the basket file parser', () => {
  let sheets: XlsxSheet[];

  beforeAll(async () => {
    sheets = await template();
  });

  it('has the data, example, stores and help sheets', () => {
    expect(sheets.map((item) => item.name)).toEqual([
      BASKET_TEMPLATE_SHEETS.data,
      TEMPLATE_SHEETS.example,
      BASKET_TEMPLATE_SHEETS.stores,
      TEMPLATE_SHEETS.help,
    ]);
    expect(sheet(sheets, BASKET_TEMPLATE_SHEETS.data).rows[0]).toEqual([
      'Сап код*',
      'Наименование SKU',
      'Розн цена Korzinka*',
      'Цена без промо Korzinka',
      'Период действия промо (вкл-но)',
      'Объём продаж (посл 10дн)*',
      'Закупочная цена',
    ]);
  });

  it('the empty data sheet is found by its headers (only data rows are missing)', () => {
    expect(
      rejection(() => readImportTable(sheets, BASKET_IMPORT_COLUMNS)),
    ).toMatchObject({
      reason: XlsxFileFailure.NoDataRows,
    });
  });

  it('example rows under the data headers are valid: no issues, every column mapped', () => {
    const example = sheet(sheets, TEMPLATE_SHEETS.example);
    const data = sheet(sheets, BASKET_TEMPLATE_SHEETS.data);
    const filled = sheets.map((item) =>
      item.name === data.name
        ? { ...item, rows: [...data.rows, ...example.rows.slice(1)] }
        : item,
    );
    const table = readImportTable(filled, BASKET_IMPORT_COLUMNS);
    expect(table.sheetName).toBe(BASKET_TEMPLATE_SHEETS.data);
    expect(table.missing).toEqual([]);
    expect(table.ignored).toEqual([]);
    expect(table.columns.size).toBe(BASKET_IMPORT_COLUMNS.length);
    const mapped = table.rows.map((row) => mapBasketRow(row, table));
    const codes = mapped.flatMap((row) =>
      row.code === null ? [] : [row.code],
    );
    const { rows, items } = checkBasketRows(mapped, {
      table,
      skuByCode: new Map(
        codes.map((code) => [
          code,
          { id: `sku-${code}`, code, name: code, archived: false },
        ]),
      ),
      previousBySku: new Map(),
      thresholdPercent: 30,
      validFrom: TODAY,
    });
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.flatMap((row) => row.issues)).toEqual([]);
    expect(items).toHaveLength(rows.length);
  });

  it('the example sheet alone is a valid file with the sales period in the header', () => {
    const table = readImportTable(
      [sheet(sheets, TEMPLATE_SHEETS.example)],
      BASKET_IMPORT_COLUMNS,
    );
    const mapped = table.rows.map((row) => mapBasketRow(row, table));
    expect(mapped.flatMap((row) => row.issues)).toEqual([]);
    const period = resolveSalesPeriod({}, table, TODAY);
    expect(period.period).toMatchObject({
      from: '2026-11-28',
      to: '2026-12-07',
      source: SalesPeriodSource.FileHeader,
    });
  });

  it('store sheet headers are recognised as store price columns', () => {
    const [, row] = sheet(sheets, BASKET_TEMPLATE_SHEETS.stores).rows;
    const headers = (row ?? []).slice(2).map(String);
    const columns = detectStorePriceColumns(
      headers.map((header, index) => ({ index, letter: `X${index}`, header })),
      [STORE],
    );
    expect(columns.map((column) => [column.code, column.kind])).toEqual([
      ['K097', 'price'],
      ['K097', 'regular'],
    ]);
  });

  it('help sheet explains every parser column', () => {
    const help = sheet(sheets, TEMPLATE_SHEETS.help);
    const described = help.rows.slice(1).map((row) => row[0]);
    for (const column of BASKET_IMPORT_COLUMNS) {
      expect(
        described.some((cell) => String(cell).startsWith(column.header)),
      ).toBe(true);
    }
  });
});
