/** Символы, которых не может быть в XML 1.0: с ними Excel считает файл повреждённым. */
// eslint-disable-next-line no-control-regex -- именно управляющие символы и вырезаем
const FORBIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const LONE_SURROGATE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

export const XML_HEADER =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export function escapeXml(value: string): string {
  return value
    .replace(FORBIDDEN, '')
    .replace(LONE_SURROGATE, '')
    .replace(/[&<>"]/g, (char) => ENTITIES[char] ?? char);
}
