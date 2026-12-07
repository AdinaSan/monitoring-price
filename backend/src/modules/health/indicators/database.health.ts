import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { describeDriverError } from './describe-driver-error';

/** Проверка PostgreSQL: простой запрос `SELECT 1` с таймаутом. */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicator: HealthIndicatorService,
    @Inject(DRIZZLE) private readonly db: Database,
  ) {}

  check<const TKey extends string>(key: TKey, timeoutMs: number) {
    return this.healthIndicator
      .check(key)
      .attempt(() => this.ping())
      .withTimeout(timeoutMs);
  }

  /** В ответ health попадает исходная причина (например, ECONNREFUSED), а не обёртка Drizzle. */
  private async ping(): Promise<void> {
    try {
      await this.db.execute(sql`select 1`);
    } catch (error: unknown) {
      throw new Error(describeDriverError(error), { cause: error });
    }
  }
}
