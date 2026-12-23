import { escapeXml, XML_HEADER } from './xml';

export interface CellStyle {
  bold?: boolean;
  /** Числовой формат Excel, например `0.00` или `dd.mm.yyyy`. */
  format?: string;
}

/** Свои числовые форматы начинаются с 164: меньшие номера заняты встроенными. */
const FIRST_CUSTOM_FORMAT_ID = 164;
const GENERAL_FORMAT_ID = 0;
/** Шрифт указан полностью (имя и размер): без них старый Excel показывает пустые ячейки. */
const FONT =
  '<sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><family val="2"/>';

const count = (items: readonly unknown[]) => String(items.length);

/** Стили ячеек книги: одинаковые сочетания «жирный + формат» получают один номер. */
export class StyleTable {
  private readonly formats: string[] = [];
  private readonly styles: { fontId: number; formatId: number }[] = [
    { fontId: 0, formatId: GENERAL_FORMAT_ID },
  ];

  /** Номер стиля для атрибута `s`; 0 — обычная ячейка. */
  idOf({ bold = false, format }: CellStyle): number {
    const fontId = bold ? 1 : 0;
    const formatId = this.formatId(format);
    const known = this.styles.findIndex(
      (style) => style.fontId === fontId && style.formatId === formatId,
    );
    return known >= 0 ? known : this.styles.push({ fontId, formatId }) - 1;
  }

  toXml(): string {
    const numFmts = this.formats.map(
      (code, index) =>
        `<numFmt numFmtId="${String(FIRST_CUSTOM_FORMAT_ID + index)}" formatCode="${escapeXml(code)}"/>`,
    );
    const xfs = this.styles.map(
      ({ fontId, formatId }) =>
        `<xf numFmtId="${String(formatId)}" fontId="${String(fontId)}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`,
    );
    return [
      XML_HEADER,
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      numFmts.length === 0
        ? ''
        : `<numFmts count="${count(numFmts)}">${numFmts.join('')}</numFmts>`,
      `<fonts count="2"><font>${FONT}</font><font><b/>${FONT}</font></fonts>`,
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>',
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
      `<cellXfs count="${count(xfs)}">${xfs.join('')}</cellXfs>`,
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
      '<dxfs count="0"/>',
      '<tableStyles count="0" defaultTableStyle="TableStyleMedium9" defaultPivotStyle="PivotStyleLight16"/>',
      '</styleSheet>',
    ].join('');
  }

  private formatId(format: string | undefined): number {
    if (format === undefined) return GENERAL_FORMAT_ID;
    const known = this.formats.indexOf(format);
    return (
      FIRST_CUSTOM_FORMAT_ID +
      (known >= 0 ? known : this.formats.push(format) - 1)
    );
  }
}
