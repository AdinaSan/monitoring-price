import { inArray, sql } from 'drizzle-orm';
import { type ProductGroup, SkuSource } from '../../../common/enums';
import { categories, skus } from '../../schema';
import type { Seeder } from '../seeder.interface';
import {
  CATEGORY_PLACEHOLDER_PREFIX,
  FIXTURE_LOAD_ORDER,
  PRODUCT_GROUP_BY_FIXTURE,
  SAP_CATEGORY_PREFIX_LENGTH,
} from './dev-seed.constants';
import { isDevSeedAllowed } from './dev-seed.guard';
import { loadDataset } from './fixtures.loader';
import { parsePack, type ParsedPack } from './pack-parser';

const SEEDER_NAME = 'dev-catalog';

interface SkuDraft {
  code: string;
  name: string;
  categoryCode: string;
  kmNumber: number | null;
  pack: ParsedPack | null;
}

/**
 * Категории и SKU из всех трёх фикстур. SAP-код — естественный ключ; при повторе в более
 * свежем файле название и КМ берутся оттуда. Названий категорий в Excel нет — категория
 * получает заглушку по SAP-префиксу, группа (dry/non-food/fresh) — где она известна.
 */
export const devCatalogSeeder: Seeder = {
  name: SEEDER_NAME,
  async run(context) {
    if (!isDevSeedAllowed(context, SEEDER_NAME)) {
      return;
    }
    const { db, logger } = context;
    const drafts = new Map<string, SkuDraft>();
    const groupByCategory = new Map<string, ProductGroup>();
    for (const set of FIXTURE_LOAD_ORDER) {
      for (const row of loadDataset(set).skus) {
        const categoryCode = row.sap_code.slice(0, SAP_CATEGORY_PREFIX_LENGTH);
        drafts.set(row.sap_code, {
          code: row.sap_code,
          name: row.name,
          categoryCode,
          kmNumber: row.km,
          pack: parsePack(row.name),
        });
        if (row.group !== null && !groupByCategory.has(categoryCode)) {
          groupByCategory.set(
            categoryCode,
            PRODUCT_GROUP_BY_FIXTURE[row.group],
          );
        }
      }
    }

    const categoryCodes = [
      ...new Set([...drafts.values()].map((draft) => draft.categoryCode)),
    ];
    await db
      .insert(categories)
      .values(
        categoryCodes.map((sapCode) => ({
          sapCode,
          nameRu: `${CATEGORY_PLACEHOLDER_PREFIX} ${sapCode}`,
          productGroup: groupByCategory.get(sapCode) ?? null,
        })),
      )
      .onConflictDoNothing({ target: categories.sapCode });
    const categoryRows = await db
      .select({ id: categories.id, sapCode: categories.sapCode })
      .from(categories)
      .where(inArray(categories.sapCode, categoryCodes));
    const categoryIdByCode = new Map(
      categoryRows.map((row) => [row.sapCode, row.id]),
    );

    await db
      .insert(skus)
      .values(
        [...drafts.values()].map((draft) => ({
          code: draft.code,
          source: SkuSource.Xlsx,
          name: draft.name,
          categoryId: categoryIdByCode.get(draft.categoryCode) ?? null,
          packQty: draft.pack?.qty ?? null,
          packUnit: draft.pack?.unit ?? null,
          kmNumber: draft.kmNumber,
        })),
      )
      .onConflictDoUpdate({
        target: skus.code,
        set: {
          name: sql`excluded.name`,
          categoryId: sql`excluded.category_id`,
          packQty: sql`excluded.pack_qty`,
          packUnit: sql`excluded.pack_unit`,
          kmNumber: sql`excluded.km_number`,
          updatedAt: sql`now()`,
        },
      });
    const withPack = [...drafts.values()].filter((d) => d.pack !== null).length;
    logger.log(
      `${SEEDER_NAME}: ${categoryCodes.length} categories, ${drafts.size} skus (${withPack} with pack size)`,
    );
  },
};
