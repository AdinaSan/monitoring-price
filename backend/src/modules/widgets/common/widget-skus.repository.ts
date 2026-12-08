import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { skus } from '../../../database/schema';
import type { SkuRef } from '../../analytics/dto/analytics-refs.dto';

/** SKU виджета: нет такого — 404 `NOT_FOUND`. */
@Injectable()
export class WidgetSkusRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async require(skuId: string): Promise<SkuRef> {
    const [row] = await this.db
      .select({ id: skus.id, code: skus.code, name: skus.name })
      .from(skus)
      .where(eq(skus.id, skuId));
    if (row === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    return row;
  }
}
