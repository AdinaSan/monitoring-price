import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { type MarketStatus, WaveStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { basketStores, baskets, tasks, waves } from '../../../database/schema';

/** Текущая волна корзины для маркета и состояние маркета в ней. */
export interface BoundBasketWave {
  id: string;
  isoYear: number;
  number: number;
  status: WaveStatus;
  startsAt: Date;
  endsAt: Date;
  /** Статус задания маркета в этой волне; null — задания нет (маркет привязан позже старта волны). */
  taskStatus: MarketStatus | null;
}

export interface BoundBasketRow {
  id: string;
  code: string;
  name: string;
  currentWave: BoundBasketWave | null;
}

/** Корзины маркета с их текущей волной — для карточки маркета. Только чтение. */
@Injectable()
export class StoresBoundBasketsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(storeId: string): Promise<BoundBasketRow[]> {
    const bound = await this.db
      .select({ id: baskets.id, code: baskets.code, name: baskets.name })
      .from(basketStores)
      .innerJoin(baskets, eq(baskets.id, basketStores.basketId))
      .where(and(eq(basketStores.storeId, storeId), isNull(baskets.archivedAt)))
      .orderBy(asc(baskets.code));
    if (bound.length === 0) {
      return [];
    }
    // Одна волна на корзину: идущая с заданием этого маркета, иначе последняя по старту.
    const shown = await this.db
      .selectDistinctOn([waves.basketId], {
        basketId: waves.basketId,
        id: waves.id,
        isoYear: waves.isoYear,
        number: waves.number,
        status: waves.status,
        startsAt: waves.startsAt,
        endsAt: waves.endsAt,
        taskStatus: tasks.status,
      })
      .from(waves)
      .leftJoin(
        tasks,
        and(eq(tasks.waveId, waves.id), eq(tasks.storeId, storeId)),
      )
      .where(
        inArray(
          waves.basketId,
          bound.map((basket) => basket.id),
        ),
      )
      .orderBy(
        waves.basketId,
        desc(
          sql`(${waves.status} = ${WaveStatus.Active} and ${tasks.id} is not null)`,
        ),
        desc(waves.startsAt),
        desc(waves.id),
      );
    const waveOf = new Map(shown.map((wave) => [wave.basketId, wave]));
    return bound.map((basket) => {
      const wave = waveOf.get(basket.id);
      return {
        ...basket,
        currentWave:
          wave === undefined
            ? null
            : {
                id: wave.id,
                isoYear: wave.isoYear,
                number: wave.number,
                status: wave.status,
                startsAt: wave.startsAt,
                endsAt: wave.endsAt,
                taskStatus: wave.taskStatus,
              },
      };
    });
  }
}
