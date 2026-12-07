import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { promoTypes } from '../../../database/schema';
import type { AppPromoTypeList } from '../dto/app-promo-type.dto';

/** Механики промо для оператора: видимые и не в архиве, в порядке суперадмина. */
@Injectable()
export class AppPromoTypesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(): Promise<AppPromoTypeList> {
    const rows = await this.db
      .select()
      .from(promoTypes)
      .where(and(isNull(promoTypes.archivedAt), eq(promoTypes.isVisible, true)))
      .orderBy(asc(promoTypes.sortOrder), asc(promoTypes.code));
    return {
      items: rows.map((row) => ({
        id: row.id,
        code: row.code,
        name_ru: row.nameRu,
        name_uz: row.nameUz,
        name_en: row.nameEn,
        paid_qty: row.paidQty,
        free_qty: row.freeQty,
        input_fields: [...row.inputFields],
      })),
    };
  }
}
