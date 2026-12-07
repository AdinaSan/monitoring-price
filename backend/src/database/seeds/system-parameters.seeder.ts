import { systemParameters } from '../schema';
import { SYSTEM_PARAMETER_DEFAULTS } from './data/system-parameters.data';
import type { Seeder } from './seeder.interface';

/**
 * Параметры системы по умолчанию. Уже существующие ключи не перезаписываются —
 * значения, изменённые суперадмином, сохраняются; новые ключи добавляются.
 */
export const systemParametersSeeder: Seeder = {
  name: 'system-parameters',
  async run({ db, logger }) {
    const inserted = await db
      .insert(systemParameters)
      .values(SYSTEM_PARAMETER_DEFAULTS.map((parameter) => ({ ...parameter })))
      .onConflictDoNothing({ target: systemParameters.key })
      .returning({ key: systemParameters.key });
    logger.log(
      `system-parameters: ${inserted.length} inserted, ${SYSTEM_PARAMETER_DEFAULTS.length - inserted.length} kept`,
    );
  },
};
