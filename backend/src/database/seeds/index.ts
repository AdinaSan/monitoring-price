import { NodeEnv } from '../../config/env.constants';
import { citiesSeeder } from './cities.seeder';
import { DEV_SEEDERS } from './dev';
import { promoTypesSeeder } from './promo-types.seeder';
import { regionsSeeder } from './regions.seeder';
import type { Seeder } from './seeder.interface';
import { superadminSeeder } from './superadmin.seeder';
import { systemParametersSeeder } from './system-parameters.seeder';

/** Сидеры в порядке выполнения (справочники раньше зависимых сущностей). */
export const SEEDERS: readonly Seeder[] = [
  regionsSeeder,
  citiesSeeder,
  promoTypesSeeder,
  systemParametersSeeder,
  superadminSeeder,
];

/**
 * Сидеры для запуска: базовые всегда, демо-данные из Excel — кроме production
 * (dev-сидеры при NODE_ENV=production отказываются работать, но здесь их и не добавляем).
 */
export function seedersFor(nodeEnv: NodeEnv): readonly Seeder[] {
  return nodeEnv === NodeEnv.Production
    ? SEEDERS
    : [...SEEDERS, ...DEV_SEEDERS];
}

export type {
  SeedContext,
  SeedDatabase,
  SeedEnv,
  Seeder,
  SeedLogger,
} from './seeder.interface';
