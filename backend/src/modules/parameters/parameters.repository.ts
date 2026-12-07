import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { SystemParameterType } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { systemParameters, users } from '../../database/schema';

export interface StoredParameter {
  key: string;
  value: unknown;
}

@Injectable()
export class ParametersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findAll(): Promise<StoredParameter[]> {
    return this.db
      .select({ key: systemParameters.key, value: systemParameters.value })
      .from(systemParameters);
  }

  /** Сохранённые параметры с автором последнего изменения — для экрана «Параметры». */
  findAllDetailed(executor: DbExecutor = this.db) {
    return executor
      .select({
        key: systemParameters.key,
        value: systemParameters.value,
        updatedAt: systemParameters.updatedAt,
        authorId: users.id,
        authorName: users.fullName,
      })
      .from(systemParameters)
      .leftJoin(users, eq(users.id, systemParameters.updatedBy));
  }

  async upsert(
    key: string,
    valueType: SystemParameterType,
    value: number | boolean | string,
    updatedBy: string,
    at: Date,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .insert(systemParameters)
      .values({ key, valueType, value, updatedBy, updatedAt: at })
      .onConflictDoUpdate({
        target: systemParameters.key,
        set: { value, updatedBy, updatedAt: at },
      });
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
