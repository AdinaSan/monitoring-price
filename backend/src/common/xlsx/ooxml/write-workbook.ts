import { strToU8, zipSync } from 'fflate';
import { SharedStrings } from './shared-strings';
import { sheetXml } from './sheet-xml';
import { StyleTable } from './style-table';
import type { WorkbookSheet } from './workbook';
import { escapeXml, XML_HEADER } from './xml';

const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const SHEET_ML = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const CREATOR = 'Korzinka Price Monitoring';

const relationship = (id: number, type: string, target: string) =>
  `<Relationship Id="rId${String(id)}" Type="${type}" Target="${target}"/>`;
const relationships = (items: readonly string[]) =>
  `${XML_HEADER}<Relationships xmlns="${PACKAGE}/relationships">${items.join('')}</Relationships>`;
const override = (part: string, type: string) =>
  `<Override PartName="${part}" ContentType="${type}"/>`;

function contentTypes(sheets: readonly WorkbookSheet[]): string {
  return [
    XML_HEADER,
    `<Types xmlns="${PACKAGE}/content-types">`,
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    override('/xl/workbook.xml', `${SHEET_ML}.sheet.main+xml`),
    ...sheets.map((_sheet, index) =>
      override(
        `/xl/worksheets/sheet${String(index + 1)}.xml`,
        `${SHEET_ML}.worksheet+xml`,
      ),
    ),
    override('/xl/styles.xml', `${SHEET_ML}.styles+xml`),
    override('/xl/sharedStrings.xml', `${SHEET_ML}.sharedStrings+xml`),
    override(
      '/docProps/core.xml',
      'application/vnd.openxmlformats-package.core-properties+xml',
    ),
    override(
      '/docProps/app.xml',
      'application/vnd.openxmlformats-officedocument.extended-properties+xml',
    ),
    '</Types>',
  ].join('');
}

function workbookXml(sheets: readonly WorkbookSheet[]): string {
  const list = sheets.map((sheet, index) => {
    const id = String(index + 1);
    return `<sheet name="${escapeXml(sheet.name)}" sheetId="${id}" r:id="rId${id}"/>`;
  });
  return [
    XML_HEADER,
    `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}/relationships">`,
    '<workbookPr defaultThemeVersion="124226"/>',
    '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>',
    `<sheets>${list.join('')}</sheets>`,
    // Значения формул считает Excel при открытии: в файле их нет.
    '<calcPr calcId="125725" fullCalcOnLoad="1"/>',
    '</workbook>',
  ].join('');
}

const coreXml = (createdAt: Date) =>
  `${XML_HEADER}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>${CREATOR}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${createdAt.toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`;
const APP_XML = `${XML_HEADER}<Properties xmlns="${OFFICE}/extended-properties"><Application>Microsoft Excel</Application></Properties>`;

/**
 * Книга xlsx по стандарту Office Open XML (ECMA-376, первая редакция): открывается в Excel 2007 и
 * новее, LibreOffice, Numbers, Google Таблицах. Своя запись вместо библиотеки: `write-excel-file`
 * нарушала порядок блоков и опускала шрифт — новые версии Excel это прощали, старые нет.
 */
export function writeWorkbook(
  sheets: readonly WorkbookSheet[],
  createdAt = new Date(),
): Buffer {
  const parts = { strings: new SharedStrings(), styles: new StyleTable() };
  const sheetFiles = sheets.map((sheet, index): [string, string] => [
    `xl/worksheets/sheet${String(index + 1)}.xml`,
    sheetXml(sheet, index === 0, parts),
  ]);
  const next = sheets.length + 1;
  const files: [string, string][] = [
    ['[Content_Types].xml', contentTypes(sheets)],
    [
      '_rels/.rels',
      relationships([
        relationship(
          1,
          `${OFFICE}/relationships/officeDocument`,
          'xl/workbook.xml',
        ),
        relationship(
          2,
          `${PACKAGE}/relationships/metadata/core-properties`,
          'docProps/core.xml',
        ),
        relationship(
          3,
          `${OFFICE}/relationships/extended-properties`,
          'docProps/app.xml',
        ),
      ]),
    ],
    ['xl/workbook.xml', workbookXml(sheets)],
    [
      'xl/_rels/workbook.xml.rels',
      relationships([
        ...sheets.map((_sheet, index) =>
          relationship(
            index + 1,
            `${OFFICE}/relationships/worksheet`,
            `worksheets/sheet${String(index + 1)}.xml`,
          ),
        ),
        relationship(next, `${OFFICE}/relationships/styles`, 'styles.xml'),
        relationship(
          next + 1,
          `${OFFICE}/relationships/sharedStrings`,
          'sharedStrings.xml',
        ),
      ]),
    ],
    ...sheetFiles,
    ['xl/styles.xml', parts.styles.toXml()],
    ['xl/sharedStrings.xml', parts.strings.toXml()],
    ['docProps/core.xml', coreXml(createdAt)],
    ['docProps/app.xml', APP_XML],
  ];
  return Buffer.from(
    zipSync(
      Object.fromEntries(files.map(([name, xml]) => [name, strToU8(xml)])),
    ),
  );
}
