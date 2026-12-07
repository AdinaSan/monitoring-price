import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const SHEET_PATH = /^xl\/worksheets\/sheet(\d+)\.xml$/;
/** В `<f>` формула пишется без `=` (так требует формат; `write-excel-file` оставляет его). */
const LEADING_EQUALS = /<f([^>]*)>=/g;

/**
 * Доводит формулы листов до формата Excel: убирает ведущий `=` и помечает формулы массива
 * (`<f t="array" ref="R3">`) — без пометки старый Excel и LibreOffice считали бы
 * `SUM(IF(диапазон…))` по одной строке. `arrays` — по листам (номер с 1) адреса ячеек.
 */
export function finishFormulas(
  file: Uint8Array,
  arrays: ReadonlyMap<number, readonly string[]>,
): Buffer {
  const entries = unzipSync(file);
  for (const [path, content] of Object.entries(entries)) {
    const match = SHEET_PATH.exec(path);
    if (match === null) continue;
    let xml = strFromU8(content).replace(LEADING_EQUALS, '<f$1>');
    for (const ref of arrays.get(Number(match[1])) ?? []) {
      xml = xml.replace(
        new RegExp(`(<c r="${ref}"[^>]*>)<f>`),
        `$1<f t="array" ref="${ref}">`,
      );
    }
    entries[path] = strToU8(xml);
  }
  return Buffer.from(zipSync(entries));
}
