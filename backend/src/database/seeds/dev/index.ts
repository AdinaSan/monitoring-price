import type { Seeder } from '../seeder.interface';
import { devBasketVersionsSeeder } from './basket-versions.seeder';
import { devBasketsSeeder } from './baskets.seeder';
import { devCatalogSeeder } from './catalog.seeder';
import { devCompetitorsSeeder } from './competitors.seeder';

/**
 * Демонстрационные данные из Excel-фикстур (CMN-0.14). Порядок важен: каталог и конкуренты
 * раньше корзин. Каждый сидер сам отказывается работать при NODE_ENV=production.
 */
export const DEV_SEEDERS: readonly Seeder[] = [
  devCatalogSeeder,
  devCompetitorsSeeder,
  devBasketsSeeder,
  devBasketVersionsSeeder,
];
