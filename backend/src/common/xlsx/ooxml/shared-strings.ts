import { escapeXml, XML_HEADER } from './xml';

/** Предел Excel: символов в одной ячейке. */
const MAX_CELL_CHARS = 32_767;
const OUTER_OR_LINE_SPACE = /^\s|\s$|\n/;

/** Общая таблица строк книги: повторяющийся текст хранится один раз. */
export class SharedStrings {
  private readonly indexes = new Map<string, number>();
  private uses = 0;

  add(value: string): number {
    const text = value.slice(0, MAX_CELL_CHARS);
    this.uses += 1;
    const known = this.indexes.get(text);
    if (known !== undefined) return known;
    const index = this.indexes.size;
    this.indexes.set(text, index);
    return index;
  }

  toXml(): string {
    const items = [...this.indexes.keys()].map((text) => {
      const space = OUTER_OR_LINE_SPACE.test(text)
        ? ' xml:space="preserve"'
        : '';
      return `<si><t${space}>${escapeXml(text)}</t></si>`;
    });
    return `${XML_HEADER}<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${String(this.uses)}" uniqueCount="${String(items.length)}">${items.join('')}</sst>`;
  }
}
