import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

/**
 * Помечает формулы как формулы массива (`<f t="array" ref="R3">`): `write-excel-file` пишет только
 * обычные. Без пометки старый Excel и LibreOffice считали бы `SUM(IF(диапазон…))` по одной строке.
 * `cells` — по листам (номер с 1, как `sheet1.xml`) список адресов `R3`.
 */
export function markArrayFormulas(
  file: Uint8Array,
  cells: ReadonlyMap<number, readonly string[]>,
): Buffer {
  if ([...cells.values()].every((list) => list.length === 0))
    return Buffer.from(file);
  const entries = unzipSync(file);
  for (const [sheet, refs] of cells) {
    const path = `xl/worksheets/sheet${String(sheet)}.xml`;
    const content = entries[path];
    if (content === undefined || refs.length === 0) continue;
    let xml = strFromU8(content);
    for (const ref of refs) {
      const cell = new RegExp(`(<c r="${ref}"[^>]*>)<f>`);
      xml = xml.replace(cell, `$1<f t="array" ref="${ref}">`);
    }
    entries[path] = strToU8(xml);
  }
  return Buffer.from(zipSync(entries));
}
