import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import { BasketVersionStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketCompetitors,
  basketVersions,
  baskets,
  chains,
  waveCompetitors,
  waves,
} from '../../../database/schema';
import { insertSelect } from '../../../database/insert-select';
import type { WaveWindow } from '../schedule/wave-window';

export interface BasketForGeneration {
  id: string;
  code: string;
  archived: boolean;
  activeVersionId: string | null;
}

/** Запись волны, фиксация конкурентов — для WaveGenerator (BE-2.07). */
@Injectable()
export class WaveGenerationRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /**
   * Корзина с активной версией; строка корзины блокируется до конца транзакции —
   * генерации одной корзины идут по очереди (вторая увидит уже созданную волну).
   */
  async lockBasket(
    tx: DbExecutor,
    basketId: string,
  ): Promise<BasketForGeneration | undefined> {
    const [basket] = await tx
      .select({
        id: baskets.id,
        code: baskets.code,
        archivedAt: baskets.archivedAt,
      })
      .from(baskets)
      .where(eq(baskets.id, basketId))
      .for('update');
    if (basket === undefined) {
      return undefined;
    }
    const [version] = await tx
      .select({ id: basketVersions.id })
      .from(basketVersions)
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
    return {
      id: basket.id,
      code: basket.code,
      archived: basket.archivedAt !== null,
      activeVersionId: version?.id ?? null,
    };
  }

  /** Вставляет волну; undefined — сбор с этим моментом старта у корзины уже есть (уникальный ключ). */
  async insertWave(
    tx: DbExecutor,
    wave: {
      basketId: string;
      versionId: string;
      window: WaveWindow;
      frozenAt: Date;
    },
  ): Promise<string | undefined> {
    const [row] = await tx
      .insert(waves)
      .values({
        basketId: wave.basketId,
        basketVersionId: wave.versionId,
        isoYear: wave.window.isoYear,
        number: wave.window.week,
        startsAt: wave.window.startsAt,
        endsAt: wave.window.endsAt,
        weightsFrozenAt: wave.frozenAt,
      })
      .onConflictDoNothing({
        target: [waves.basketId, waves.startsAt],
      })
      .returning({ id: waves.id });
    return row?.id;
  }

  async findWaveId(
    tx: DbExecutor,
    basketId: string,
    window: WaveWindow,
  ): Promise<string | undefined> {
    const [row] = await tx
      .select({ id: waves.id })
      .from(waves)
      .where(
        and(eq(waves.basketId, basketId), eq(waves.startsAt, window.startsAt)),
      );
    return row?.id;
  }

  /** Сбор корзины, начатый не раньше `since`: повтор ручного запуска (двойное нажатие, ретрай). */
  async findStartedSince(
    tx: DbExecutor,
    basketId: string,
    since: Date,
  ): Promise<string | undefined> {
    const [row] = await tx
      .select({ id: waves.id })
      .from(waves)
      .where(and(eq(waves.basketId, basketId), gte(waves.startsAt, since)))
      .orderBy(desc(waves.startsAt))
      .limit(1);
    return row?.id;
  }

  /** Копирует текущих неархивных конкурентов корзины в волну; возвращает их количество. */
  async freezeCompetitors(
    tx: DbExecutor,
    waveId: string,
    basketId: string,
    frozenAt: Date,
  ): Promise<number> {
    const source = tx
      .select({
        waveId: sql`${waveId}::uuid`.as('wave_id'),
        chainId: basketCompetitors.chainId,
        createdAt: sql`${frozenAt.toISOString()}::timestamptz`.as('created_at'),
      })
      .from(basketCompetitors)
      .innerJoin(
        chains,
        and(
          eq(chains.id, basketCompetitors.chainId),
          isNull(chains.archivedAt),
        ),
      )
      .where(eq(basketCompetitors.basketId, basketId));
    await tx.execute(
      insertSelect(
        waveCompetitors,
        [
          waveCompetitors.waveId,
          waveCompetitors.chainId,
          waveCompetitors.createdAt,
        ],
        source,
      ),
    );
    const [frozen] = await tx
      .select({ value: count() })
      .from(waveCompetitors)
      .where(eq(waveCompetitors.waveId, waveId));
    return frozen?.value ?? 0;
  }
}
