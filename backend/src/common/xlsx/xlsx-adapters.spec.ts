import { zipSync } from 'fflate';
import { ExcelXlsxReader } from './excel-xlsx.reader';
import { ExcelXlsxWriter } from './excel-xlsx.writer';
import { escapeFormula } from './formula-injection';
import { XlsxFileError, XlsxFileFailure } from './xlsx.types';
import { inspectXlsxArchive } from './zip-inspector';
import { xlsxFailureOf } from '../testing/xlsx-failure';

const reader = new ExcelXlsxReader();
const writer = new ExcelXlsxWriter();

async function failureOf(work: Promise<unknown>): Promise<XlsxFileError> {
  try {
    await work;
  } catch (error: unknown) {
    if (error instanceof XlsxFileError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected XlsxFileError');
}

describe('xlsx adapters (read-excel-file и своя запись OOXML)', () => {
  it('writes and reads back sheets, numbers, dates and Cyrillic text', async () => {
    const content = await writer.write([
      {
        name: 'Данные',
        rows: [
          ['Сап код', 'Цена', 'Срок РМ'],
          ['101010102-00005', 4790, new Date(Date.UTC(2026, 10, 5))],
          ['=HYPERLINK("http://x")', -5, null],
        ],
        headerRows: 1,
        columnWidths: [20, 10, 12],
      },
      { name: 'Второй', rows: [['a']] },
    ]);
    const sheets = await reader.read(content);
    expect(sheets.map((sheet) => sheet.name)).toEqual(['Данные', 'Второй']);
    expect(sheets[0]?.rows[1]).toEqual([
      '101010102-00005',
      4790,
      new Date(Date.UTC(2026, 10, 5)),
    ]);
    expect(sheets[0]?.rows[2]?.[0]).toBe('\'=HYPERLINK("http://x")');
    expect(sheets[0]?.rows[2]?.[1]).toBe(-5);
  });

  it('escapes strings that Excel would run as a formula', () => {
    expect(escapeFormula('=1+1')).toBe("'=1+1");
    expect(escapeFormula('+998901234567')).toBe("'+998901234567");
    expect(escapeFormula('-')).toBe("'-");
    expect(escapeFormula('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeFormula('Молоко 1 л')).toBe('Молоко 1 л');
  });

  it('rejects .xls, .xlsb, non-zip and empty content', async () => {
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect((await failureOf(reader.read(ole))).params).toEqual({
      format: 'xls',
    });
    const xlsb = Buffer.from(
      zipSync({
        'xl/workbook.bin': new Uint8Array([1]),
        '[Content_Types].xml': new Uint8Array([1]),
      }),
    );
    expect((await failureOf(reader.read(xlsb))).params).toEqual({
      format: 'xlsb',
    });
    expect((await failureOf(reader.read(Buffer.from('a;b')))).reason).toBe(
      XlsxFileFailure.FileCorrupted,
    );
    expect((await failureOf(reader.read(Buffer.alloc(0)))).reason).toBe(
      XlsxFileFailure.FileEmpty,
    );
  });

  it('stops a zip bomb by the real unpacked size, not the declared one', () => {
    const bomb = zipSync(
      { 'xl/workbook.xml': new Uint8Array(4 * 1024 * 1024) },
      { level: 9 },
    );
    expect(bomb.length).toBeLessThan(64 * 1024);
    const limits = { maxUncompressedBytes: 1024 * 1024, maxEntries: 10 };
    expect(
      xlsxFailureOf(() => {
        inspectXlsxArchive(bomb, limits);
      }).reason,
    ).toBe(XlsxFileFailure.ArchiveTooLarge);
    const many = zipSync(
      Object.fromEntries(
        Array.from({ length: 11 }, (_, index) => [
          `f${index}.xml`,
          new Uint8Array(1),
        ]),
      ),
    );
    expect(
      xlsxFailureOf(() => {
        inspectXlsxArchive(many, limits);
      }).reason,
    ).toBe(XlsxFileFailure.ArchiveTooLarge);
  });
});
