import { strFromU8, unzipSync } from 'fflate';
import { writeWorkbook } from './write-workbook';
import type { WorkbookSheet } from './workbook';

const SHEET: WorkbookSheet = {
  name: 'Цены & акции',
  frozenRows: 1,
  columnWidths: [20, 10],
  rows: [
    [{ kind: 'text', value: 'A <b> "q"', bold: true, span: 2 }, null],
    [
      { kind: 'number', value: 4.5, format: '0.00' },
      { kind: 'text', value: ' пробел\u0000\nстрока' },
      { kind: 'formula', formula: 'IF(A2<5,A2,0)', array: false },
      { kind: 'formula', formula: 'SUM(IF(A2:B2>3,A2:B2))', array: true },
      { kind: 'boolean', value: true },
    ],
  ],
};

function partsOf(sheets: readonly WorkbookSheet[]): Map<string, string> {
  const files = unzipSync(new Uint8Array(writeWorkbook(sheets)));
  return new Map(
    Object.entries(files).map(([name, content]) => [name, strFromU8(content)]),
  );
}

/** Имена вложенных блоков верхнего уровня в порядке появления. */
function order(xml: string, names: readonly string[]): string[] {
  return names
    .map((name) => ({ name, at: xml.indexOf(`<${name}`) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ name }) => name);
}

describe('writeWorkbook: valid Office Open XML for Excel 2007+', () => {
  const parts = partsOf([SHEET, { ...SHEET, name: 'Второй' }]);
  const sheet = parts.get('xl/worksheets/sheet1.xml') ?? '';
  const styles = parts.get('xl/styles.xml') ?? '';

  it('keeps the element order the schema requires', () => {
    const required = [
      'dimension',
      'sheetViews',
      'sheetFormatPr',
      'cols',
      'sheetData',
      'mergeCells',
      'pageMargins',
    ];
    expect(order(sheet, required)).toEqual(required);
    const styleOrder = [
      'numFmts',
      'fonts',
      'fills',
      'borders',
      'cellStyleXfs',
      'cellXfs',
      'cellStyles',
      'dxfs',
    ];
    expect(order(styles, styleOrder)).toEqual(styleOrder);
  });

  it('names the font and its size and never writes empty containers', () => {
    expect(styles).toContain('<sz val="11"/>');
    expect(styles).toContain('<name val="Calibri"/>');
    expect(parts.get('xl/workbook.xml')).not.toContain('definedNames');
    const plain = partsOf([{ name: 'A', frozenRows: 0, rows: [] }]);
    const empty = plain.get('xl/worksheets/sheet1.xml') ?? '';
    expect(empty).not.toMatch(/<(cols|mergeCells)/);
    expect(plain.get('xl/styles.xml')).not.toContain('<numFmts');
  });

  it('lists every part in the content types', () => {
    const types = parts.get('[Content_Types].xml') ?? '';
    for (const name of parts.keys()) {
      if (name.startsWith('xl/') && !name.endsWith('.rels')) {
        expect(types).toContain(`/${name}`);
      }
    }
  });

  it('escapes text, drops control characters, keeps spaces and formulas', () => {
    const strings = parts.get('xl/sharedStrings.xml') ?? '';
    expect(strings).toContain('A &lt;b&gt; &quot;q&quot;');
    expect(strings).toContain('<t xml:space="preserve"> пробел\nстрока</t>');
    expect(sheet).toContain('<f>IF(A2&lt;5,A2,0)</f>');
    expect(sheet).toContain(
      '<f t="array" ref="D2">SUM(IF(A2:B2&gt;3,A2:B2))</f>',
    );
    expect(sheet).toContain('<mergeCell ref="A1:B1"/>');
    expect(parts.get('xl/workbook.xml')).toContain('Цены &amp; акции');
  });
});
