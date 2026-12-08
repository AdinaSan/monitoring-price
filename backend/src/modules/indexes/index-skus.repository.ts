import { Inject, Injectable } from '@nestjs/common';
import { inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { skus } from '../../database/schema';

/** Код и название SKU для списков индексов. */
export interface SkuRef {
  id: string;
  code: string;
  name: string;
}

/** Справочные данные SKU для ответов индексов (BE-11.02, BE-11.04). */
@Injectable()
export class IndexSkusRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async byIds(ids: readonly string[]): Promise<Map<string, SkuRef>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.db
      .select({ id: skus.id, code: skus.code, name: skus.name })
      .from(skus)
      .where(inArray(skus.id, unique));
    return new Map(rows.map((row) => [row.id, row]));
  }
}

/** Ссылка на SKU в ответе; SKU пропал из справочника — id вместо кода и названия. */
export function skuRefOf(
  refs: ReadonlyMap<string, SkuRef>,
  id: string,
): SkuRef {
  return refs.get(id) ?? { id, code: id, name: id };
}
