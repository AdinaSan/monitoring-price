const CYRILLIC_K = /К/g;
const LATIN_K = 'K';
const SPACES = /\s+/g;

/**
 * Код магазина Korzinka для сравнения: `k097`, `K 097` и `К097` с русской «К» — это `K097`
 * (как в колонках цен файла корзины).
 */
export function normalizeStoreCode(code: string): string {
  return code.replace(SPACES, '').toUpperCase().replace(CYRILLIC_K, LATIN_K);
}
