import { Test } from '@nestjs/testing';
import { ChainKind, ImportRowAction } from '../../../common/enums';
import { ExcelXlsxReader } from '../../../common/xlsx/excel-xlsx.reader';
import { ExcelXlsxWriter } from '../../../common/xlsx/excel-xlsx.writer';
import { XlsxWriter } from '../../../common/xlsx/xlsx.ports';
import {
  XlsxFileFailure,
  type XlsxSheet,
} from '../../../common/xlsx/xlsx.types';
import { BasketImportColumn } from '../../basket-versions/import/basket-import.columns';
import { readImportTable } from '../../imports/columns/import-table';
import { TEMPLATE_SHEETS } from '../../imports/template/import-template';
import { competitorBlocks, matchBlocks } from '../domain/competitor-blocks';
import { mapHistoryRows } from '../domain/history-row.mapper';
import {
  COMPETITOR_PRICE_HEADER,
  HISTORY_COLUMNS,
} from '../history-import.constants';
import { HistoryWavesRepository } from '../history-waves.repository';
import {
  CHAIN_PLACEHOLDER,
  EXAMPLE_CHAIN_FALLBACK,
  HISTORY_TEMPLATE_SHEETS,
} from './history-template';
import { HistoryTemplateService } from './history-template.service';

const CHAINS = [
  { name: 'Baraka', kind: ChainKind.Chain },
  { name: 'Havas', kind: ChainKind.Chain },
  { name: 'Чорсу', kind: ChainKind.Bazaar },
];
const DIRECTORY = CHAINS.map((chain) => ({
  id: `id-${chain.name}`,
  name: chain.name.toUpperCase(),
}));

async function template(
  chains: readonly { name: string; kind: ChainKind }[],
): Promise<XlsxSheet[]> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      HistoryTemplateService,
      { provide: XlsxWriter, useClass: ExcelXlsxWriter },
      {
        provide: HistoryWavesRepository,
        useValue: { activeChains: () => Promise.resolve(chains) },
      },
    ],
  }).compile();
  const file = await moduleRef.get(HistoryTemplateService).build();
  return new ExcelXlsxReader().read(file);
}

function sheet(sheets: readonly XlsxSheet[], name: string): XlsxSheet {
  const found = sheets.find((item) => item.name === name);
  if (found === undefined) throw new Error(`no sheet ${name}`);
  return found;
}

function rejection(run: () => unknown): unknown {
  try {
    run();
    return null;
  } catch (error: unknown) {
    return error;
  }
}

/** Разбор листов так же, как при загрузке прошлой волны (readHistoryFile + сервис). */
function parse(sheets: readonly XlsxSheet[]) {
  const table = readImportTable(sheets, HISTORY_COLUMNS);
  const { matched, unknown } = matchBlocks(
    competitorBlocks(table, sheets),
    DIRECTORY,
  );
  const codes = table.rows.map((row) =>
    String(row.cells.get(BasketImportColumn.SapCode)),
  );
  const rows = mapHistoryRows(
    table,
    matched,
    new Map(codes.map((code) => [code, `sku-${code}`])),
  );
  return { table, matched, unknown, rows };
}

describe('past wave template is accepted by the past wave parser', () => {
  let sheets: XlsxSheet[];

  beforeAll(async () => {
    sheets = await template(CHAINS);
  });

  it('data sheet: Korzinka columns and a block per active chain with «Розн цена» below', () => {
    expect(sheets.map((item) => item.name)).toEqual([
      HISTORY_TEMPLATE_SHEETS.data,
      TEMPLATE_SHEETS.example,
      HISTORY_TEMPLATE_SHEETS.chains,
      TEMPLATE_SHEETS.help,
    ]);
    const [header, subHeader] = sheet(
      sheets,
      HISTORY_TEMPLATE_SHEETS.data,
    ).rows;
    expect(header).toEqual([
      'Сап код*',
      'Наименование SKU',
      'Розн цена Korzinka*',
      'Объём продаж (посл 10дн)*',
      'Baraka',
      'Havas',
      'Чорсу',
    ]);
    expect(subHeader?.slice(4)).toEqual(
      CHAINS.map(() => COMPETITOR_PRICE_HEADER),
    );
    expect(sheet(sheets, HISTORY_TEMPLATE_SHEETS.chains).rows[3]).toEqual([
      'Чорсу',
      'базар',
    ]);
  });

  it('the empty data sheet is found by its headers (only data rows are missing)', () => {
    expect(
      rejection(() => readImportTable(sheets, HISTORY_COLUMNS)),
    ).toMatchObject({
      reason: XlsxFileFailure.NoDataRows,
    });
  });

  it('example rows under the data headers: every chain matched, rows valid', () => {
    const data = sheet(sheets, HISTORY_TEMPLATE_SHEETS.data);
    const example = sheet(sheets, TEMPLATE_SHEETS.example);
    const filled = sheets.map((item) =>
      item.name === data.name
        ? { ...item, rows: [...data.rows, ...example.rows.slice(2)] }
        : item,
    );
    const { table, matched, unknown, rows } = parse(filled);
    expect(table.sheetName).toBe(HISTORY_TEMPLATE_SHEETS.data);
    expect(table.missing).toEqual([]);
    expect(matched.map((block) => block.chainId)).toEqual(
      DIRECTORY.map((chain) => chain.id),
    );
    expect(unknown).toEqual([]);
    expect(rows.flatMap((row) => row.issues)).toEqual([]);
    expect(rows.map((row) => row.action)).toEqual(
      rows.map(() => ImportRowAction.Create),
    );
    expect(rows[0]?.values.prices.map((price) => price.price)).toEqual([
      4_900,
      null,
      null,
    ]);
  });

  it('the example sheet alone is a valid past wave file', () => {
    const { rows, unknown } = parse([sheet(sheets, TEMPLATE_SHEETS.example)]);
    expect(unknown).toEqual([]);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.flatMap((row) => row.issues)).toEqual([]);
    expect(rows[1]?.values.prices.map((price) => price.price)).toEqual([
      92_500.5, 87_900,
    ]);
  });

  it('without active chains: a placeholder block in data, reference chains in the example', async () => {
    const empty = await template([]);
    const [header] = sheet(empty, HISTORY_TEMPLATE_SHEETS.data).rows;
    expect(header?.slice(4)).toEqual([CHAIN_PLACEHOLDER]);
    const [exampleHeader] = sheet(empty, TEMPLATE_SHEETS.example).rows;
    expect(exampleHeader?.slice(4)).toEqual(EXAMPLE_CHAIN_FALLBACK);
  });

  it('help sheet explains every column and the competitor block', () => {
    const described = sheet(sheets, TEMPLATE_SHEETS.help)
      .rows.slice(1)
      .map((row) => String(row[0]));
    for (const column of HISTORY_COLUMNS) {
      expect(described.some((cell) => cell.startsWith(column.header))).toBe(
        true,
      );
    }
    expect(described.some((cell) => cell.includes('блок конкурента'))).toBe(
      true,
    );
  });
});
