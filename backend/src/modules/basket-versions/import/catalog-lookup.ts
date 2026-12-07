import type { DbExecutor } from '../../../database/database.types';
import type { SkusRepository } from '../../skus/skus.repository';
import { SKU_BULK_CHUNK_SIZE } from '../../skus/skus.constants';
import type { CatalogSku } from './basket-row.checks';

/** SKU справочника по кодам (в том числе архивные — чтобы сказать «в архиве», а не «нет»). */
export async function findCatalogSkus(
  skus: SkusRepository,
  codes: readonly string[],
  executor?: DbExecutor,
): Promise<Map<string, CatalogSku>> {
  const unique = [...new Set(codes)];
  const result = new Map<string, CatalogSku>();
  for (let start = 0; start < unique.length; start += SKU_BULK_CHUNK_SIZE) {
    const rows = await skus.findByCodes(
      unique.slice(start, start + SKU_BULK_CHUNK_SIZE),
      executor,
    );
    for (const row of rows) {
      result.set(row.code, {
        id: row.id,
        code: row.code,
        name: row.name,
        archived: row.archivedAt !== null,
      });
    }
  }
  return result;
}
