import { asc, eq } from 'drizzle-orm';
import { SystemParameterKey, UserRole } from '../../common/enums';
import {
  ARGON2ID_HASH_PREFIX,
  verifyPassword,
} from '../../common/security/password-hasher';
import {
  cities,
  promoTypes,
  regions,
  systemParameters,
  users,
} from '../schema';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../testing/pglite-database';
import { CITY_SEEDS } from './data/cities.data';
import { PROMO_TYPE_SEEDS } from './data/promo-types.data';
import { REGION_SEEDS } from './data/regions.data';
import { SYSTEM_PARAMETER_DEFAULTS } from './data/system-parameters.data';
import { SEEDERS } from './index';
import type { SeedEnv, SeedLogger } from './seeder.interface';

const PGLITE_TIMEOUT_MS = 60_000;
const SUPERADMIN_EMAIL = 'Admin@Korzinka.test';
const SUPERADMIN_PASSWORD = 'correct-horse-battery-staple';
const TUNED_LOCK_TIMEOUT_MINUTES = 240;

describe('seeders (PGlite)', () => {
  let database: MigratedTestDatabase;
  const messages: string[] = [];
  const logger: SeedLogger = {
    log: (message) => messages.push(message),
    warn: (message) => messages.push(message),
  };
  const env: SeedEnv = {
    SEED_SUPERADMIN_EMAIL: SUPERADMIN_EMAIL,
    SEED_SUPERADMIN_PASSWORD: SUPERADMIN_PASSWORD,
  };

  const runAll = async (seedEnv: SeedEnv = env): Promise<void> => {
    for (const seeder of SEEDERS) {
      await seeder.run({ db: database.db, env: seedEnv, logger });
    }
  };

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
    await runAll();
  }, PGLITE_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  it('seeds all regions of Uzbekistan with Tashkent city first', async () => {
    const rows = await database.db
      .select()
      .from(regions)
      .orderBy(asc(regions.sortOrder));

    expect(rows).toHaveLength(REGION_SEEDS.length);
    expect(rows[0]).toMatchObject({ code: 'UZ-TK', nameRu: 'г. Ташкент' });
    expect(rows.every((row) => row.nameUz && row.nameEn)).toBe(true);
  });

  it('seeds the cities of every region and keeps the ones changed by hand', async () => {
    const seeds = Object.values(CITY_SEEDS).flat();
    expect(Object.keys(CITY_SEEDS).sort()).toEqual(
      REGION_SEEDS.map((region) => region.code).sort(),
    );
    // Узбекские названия — новая латиница: без апострофов и диграфов sh/ch.
    expect(seeds.filter(([, uz]) => /sh|ch|['ʻʼ‘’]/iu.test(uz))).toEqual([]);
    expect(await database.db.$count(cities)).toBe(seeds.length);

    const archivedAt = new Date();
    await database.db
      .update(cities)
      .set({ archivedAt })
      .where(eq(cities.nameRu, 'Газли'));
    await runAll();
    expect(await database.db.$count(cities)).toBe(seeds.length);
  });

  it('seeds default promo types and system parameters', async () => {
    const promo = await database.db.select().from(promoTypes);
    const params = await database.db.select().from(systemParameters);

    expect(promo.map((row) => row.code).sort()).toEqual(
      PROMO_TYPE_SEEDS.map((seed) => seed.code).sort(),
    );
    expect(params).toHaveLength(SYSTEM_PARAMETER_DEFAULTS.length);
    expect(Object.values(SystemParameterKey).sort()).toEqual(
      params.map((row) => row.key).sort(),
    );
  });

  it('creates the superadmin with an argon2id hash and never logs the password', async () => {
    const [admin] = await database.db
      .select()
      .from(users)
      .where(eq(users.role, UserRole.Super));

    expect(admin?.login).toBe(SUPERADMIN_EMAIL.toLowerCase());
    expect(admin?.passwordHash?.startsWith(ARGON2ID_HASH_PREFIX)).toBe(true);
    await expect(
      verifyPassword(admin?.passwordHash ?? '', SUPERADMIN_PASSWORD),
    ).resolves.toBe(true);
    expect(messages.join('\n')).not.toContain(SUPERADMIN_PASSWORD);
  });

  it('is idempotent and keeps values tuned by the superadmin', async () => {
    await database.db
      .update(systemParameters)
      .set({ value: TUNED_LOCK_TIMEOUT_MINUTES })
      .where(eq(systemParameters.key, SystemParameterKey.LockTimeoutMinutes));
    const [adminBefore] = await database.db
      .select()
      .from(users)
      .where(eq(users.role, UserRole.Super));

    await runAll({ ...env, SEED_SUPERADMIN_PASSWORD: 'another-password-123' });

    const [lockTimeout] = await database.db
      .select()
      .from(systemParameters)
      .where(eq(systemParameters.key, SystemParameterKey.LockTimeoutMinutes));
    const admins = await database.db
      .select()
      .from(users)
      .where(eq(users.role, UserRole.Super));

    expect(lockTimeout?.value).toBe(TUNED_LOCK_TIMEOUT_MINUTES);
    expect(admins).toHaveLength(1);
    expect(admins[0]?.passwordHash).toBe(adminBefore?.passwordHash);
    expect(await database.db.$count(regions)).toBe(REGION_SEEDS.length);
    expect(await database.db.$count(promoTypes)).toBe(PROMO_TYPE_SEEDS.length);
  });

  it('skips the superadmin when credentials are not configured', async () => {
    messages.length = 0;
    await runAll({});

    expect(messages.some((message) => message.startsWith('superadmin:'))).toBe(
      true,
    );
  });
});
