import { sql } from 'drizzle-orm';
import { cities, regions } from '../../../database/schema';

/**
 * Названия города и региона на узбекском и английском для списков маркетов.
 * Перевод города необязателен (`cities.name_uz/name_en` могут быть пустыми) — тогда отдаём русское.
 */
export const LOCALIZED_PLACE_COLUMNS = {
  cityNameUz: sql<string>`coalesce(${cities.nameUz}, ${cities.nameRu})`,
  cityNameEn: sql<string>`coalesce(${cities.nameEn}, ${cities.nameRu})`,
  regionNameUz: regions.nameUz,
  regionNameEn: regions.nameEn,
};
