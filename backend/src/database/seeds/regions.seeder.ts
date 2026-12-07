import { sql } from 'drizzle-orm';
import { regions } from '../schema';
import { REGION_SEEDS } from './data/regions.data';
import type { Seeder } from './seeder.interface';

/**
 * Регионы Узбекистана. Справочник принадлежит сиду: при повторном запуске названия
 * и порядок обновляются по коду ISO, записи не дублируются.
 */
export const regionsSeeder: Seeder = {
  name: 'regions',
  async run({ db, logger }) {
    const rows = REGION_SEEDS.map((region, index) => ({
      ...region,
      sortOrder: index,
    }));
    await db
      .insert(regions)
      .values(rows)
      .onConflictDoUpdate({
        target: regions.code,
        set: {
          nameRu: sql`excluded.name_ru`,
          nameUz: sql`excluded.name_uz`,
          nameEn: sql`excluded.name_en`,
          sortOrder: sql`excluded.sort_order`,
          updatedAt: sql`now()`,
        },
      });
    logger.log(`regions: ${rows.length} upserted`);
  },
};
