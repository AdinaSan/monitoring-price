import { cities, regions } from '../schema';
import { CITY_SEEDS } from './data/cities.data';
import type { Seeder } from './seeder.interface';

const cityKey = (regionId: string, nameRu: string): string =>
  `${regionId}:${nameRu.trim().toLowerCase()}`;

/**
 * Города Узбекистана, чтобы не вносить их руками. Добавляются только недостающие: город, который
 * уже есть в регионе (заведённый руками, переименованный перевод, архивный), не трогаем.
 */
export const citiesSeeder: Seeder = {
  name: 'cities',
  async run({ db, logger }) {
    const [regionRows, existing] = await Promise.all([
      db.select({ id: regions.id, code: regions.code }).from(regions),
      db
        .select({ regionId: cities.regionId, nameRu: cities.nameRu })
        .from(cities),
    ]);
    const known = new Set(
      existing.map((city) => cityKey(city.regionId, city.nameRu)),
    );
    const missing = regionRows
      .flatMap((region) =>
        (CITY_SEEDS[region.code] ?? []).map(([nameRu, nameUz, nameEn]) => ({
          regionId: region.id,
          nameRu,
          nameUz,
          nameEn,
        })),
      )
      .filter((city) => !known.has(cityKey(city.regionId, city.nameRu)));
    if (missing.length > 0) {
      await db.insert(cities).values(missing).onConflictDoNothing();
    }
    logger.log(`cities: ${missing.length} inserted, ${existing.length} kept`);
  },
};
