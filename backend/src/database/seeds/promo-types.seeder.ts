import { promoTypes } from '../schema';
import { PROMO_TYPE_SEEDS } from './data/promo-types.data';
import type { Seeder } from './seeder.interface';

/**
 * Типы промо по умолчанию (ТЗ §6). Если тип с таким кодом уже есть — не трогаем:
 * названия и правила индекса суперадмин настраивает в «Параметры → Типы промо».
 */
export const promoTypesSeeder: Seeder = {
  name: 'promo-types',
  async run({ db, logger }) {
    const rows = PROMO_TYPE_SEEDS.map((promoType, index) => ({
      ...promoType,
      sortOrder: index,
    }));
    const inserted = await db
      .insert(promoTypes)
      .values(rows)
      .onConflictDoNothing({ target: promoTypes.code })
      .returning({ id: promoTypes.id });
    logger.log(
      `promo-types: ${inserted.length} inserted, ${rows.length - inserted.length} kept`,
    );
  },
};
