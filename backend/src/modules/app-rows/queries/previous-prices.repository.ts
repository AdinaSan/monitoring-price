import { Inject, Injectable } from '@nestjs/common';
import {
  aliasedTable,
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import {
  MarketStatus,
  RowAvailability,
  RowStatus,
} from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import { taskRows, tasks, waves } from '../../../database/schema';

/** Прошлая цена строки (`AppRow.previous`). */
export interface PreviousPrice {
  shelfPrice: number;
  regularPrice: number | null;
  collectedAt: Date;
}

const past = aliasedTable(taskRows, 'past');
const pastTask = aliasedTable(tasks, 'past_task');
const pastWave = aliasedTable(waves, 'past_wave');

/**
 * Прошлая цена SKU в маркете — один запрос на все строки (LATERAL, индекс
 * `task_rows(sku_id, store_id, created_at)`): последняя строка того же SKU в том же маркете
 * из волны, начавшейся раньше волны строки, с наличием «Есть» и ценой на полке, если она
 * утверждена (маркет «Утверждено», ТЗ §6 «Какие строки») или принята офисом
 * («Проверено офисом», ТЗ §7) — принятая офисом цена уже проверена человеком,
 * а утверждение маркета может отставать от старта следующей волны.
 * Нет в наличии, аналог и непроверенные строки прошлой ценой не считаются.
 */
@Injectable()
export class PreviousPricesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async forRows(
    rowIds: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<Map<string, PreviousPrice>> {
    if (rowIds.length === 0) {
      return new Map();
    }
    const previous = executor
      .select({
        shelfPrice: past.shelfPrice,
        regularPrice: past.regularPrice,
        enteredAt: past.enteredAt,
        collectedAt: pastTask.collectedAt,
        updatedAt: past.updatedAt,
      })
      .from(past)
      .innerJoin(pastTask, eq(pastTask.id, past.taskId))
      .innerJoin(pastWave, eq(pastWave.id, pastTask.waveId))
      .where(
        and(
          eq(past.skuId, taskRows.skuId),
          eq(past.storeId, taskRows.storeId),
          lt(pastWave.startsAt, waves.startsAt),
          eq(past.availability, RowAvailability.InStock),
          isNotNull(past.shelfPrice),
          or(
            eq(pastTask.status, MarketStatus.Approved),
            eq(past.status, RowStatus.OfficeChecked),
          ),
        ),
      )
      .orderBy(desc(pastWave.startsAt), desc(past.createdAt))
      .limit(1)
      .as('previous');
    const rows = await executor
      .select({
        rowId: taskRows.id,
        shelfPrice: previous.shelfPrice,
        regularPrice: previous.regularPrice,
        enteredAt: previous.enteredAt,
        collectedAt: previous.collectedAt,
        updatedAt: previous.updatedAt,
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoinLateral(previous, sql`true`)
      .where(inArray(taskRows.id, [...rowIds]));
    const prices = new Map<string, PreviousPrice>();
    for (const found of rows) {
      if (found.shelfPrice === null) {
        continue;
      }
      prices.set(found.rowId, {
        shelfPrice: found.shelfPrice,
        regularPrice: found.regularPrice,
        collectedAt: found.enteredAt ?? found.collectedAt ?? found.updatedAt,
      });
    }
    return prices;
  }
}
