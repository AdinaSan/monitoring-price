/** Браузер и ОС по User-Agent — для списка сеансов («Chrome · macOS»). Порядок важен: Edge и Opera содержат «Chrome». */
const BROWSER_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ['Edge', /Edg(e|A|iOS)?\//],
  ['Opera', /OPR\/|Opera/],
  ['Yandex', /YaBrowser\//],
  ['Firefox', /Firefox\/|FxiOS\//],
  ['Chrome', /Chrome\/|CriOS\//],
  ['Safari', /Version\/[\d.]+.*Safari\//],
];

const OS_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ['iOS', /iPhone|iPad|iPod/],
  ['Android', /Android/],
  ['Windows', /Windows NT/],
  ['macOS', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
];

export interface DeviceInfo {
  browser: string | null;
  os: string | null;
}

function match(
  userAgent: string,
  patterns: readonly (readonly [string, RegExp])[],
): string | null {
  return patterns.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? null;
}

export function describeDevice(userAgent: string | null): DeviceInfo {
  if (userAgent === null) {
    return { browser: null, os: null };
  }
  return {
    browser: match(userAgent, BROWSER_PATTERNS),
    os: match(userAgent, OS_PATTERNS),
  };
}
