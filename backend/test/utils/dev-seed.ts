import { SEEDERS } from '../../src/database/seeds';
import { DEV_SEEDERS } from '../../src/database/seeds/dev';
import type { SeedLogger } from '../../src/database/seeds/seeder.interface';
import type { TestDatabase } from '../../src/database/testing/pglite-database';
import { NodeEnv } from '../../src/config/env.constants';
import type { FakeClock } from '../../src/common/testing/fake-clock';

const silentLogger: SeedLogger = {
  log: () => undefined,
  warn: () => undefined,
};

/** Справочники и демо-данные из Excel (dev-сид): KVI и First Price, еженедельно в понедельник. */
export async function seedDevData(db: TestDatabase): Promise<void> {
  for (const seeder of [...SEEDERS, ...DEV_SEEDERS]) {
    await seeder.run({
      db,
      env: { NODE_ENV: NodeEnv.Development },
      logger: silentLogger,
    });
  }
}

/** Переставляет управляемые часы на момент `at` (вперёд или назад). */
export function setClock(clock: FakeClock, at: Date): void {
  clock.advance(at.getTime() - clock.now().getTime());
}
