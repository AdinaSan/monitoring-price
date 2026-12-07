import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import {
  AssignmentKind,
  type MarketStatus,
  type WaveStatus,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  stores,
  tasks,
  userRegions,
  users,
  waves,
} from '../../database/schema';

export interface TaskForTake {
  id: string;
  waveId: string;
  regionId: string;
  status: MarketStatus;
  operatorId: string | null;
  /** `self_picked` — маркет взят сам из свободных: для доступа он остаётся свободным. */
  assignmentKind: AssignmentKind | null;
  storeName: string;
  wave: { status: WaveStatus; endsAt: Date };
}

export interface StartTaskCommand {
  at: Date;
  status: MarketStatus;
  /** Свободный маркет: закрепить за взявшим как `self_picked`. */
  selfPickBy: string | null;
}

const nextVersion = sql`${tasks.version} + 1`;

/** Запись при взятии маркета (BE-3.02). Все методы — внутри транзакции `take`. */
@Injectable()
export class TaskTakeRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /**
   * Блокировка строки оператора: взятия одного оператора идут по очереди (порядок
   * «оператор → задание» везде одинаковый — без взаимоблокировок).
   */
  async lockOperator(tx: DbExecutor, operatorId: string): Promise<void> {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, operatorId))
      .for('update');
  }

  /** Задание с волной и названием маркета под блокировкой строки задания. */
  async taskForTake(
    tx: DbExecutor,
    taskId: string,
  ): Promise<TaskForTake | undefined> {
    const [row] = await tx
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        status: tasks.status,
        operatorId: tasks.operatorId,
        assignmentKind: tasks.assignmentKind,
        storeName: stores.name,
        wave: { status: waves.status, endsAt: waves.endsAt },
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId))
      .for('update', { of: tasks });
    return row;
  }

  async worksInRegion(
    tx: DbExecutor,
    operatorId: string,
    regionId: string,
  ): Promise<boolean> {
    const [row] = await tx
      .select({ userId: userRegions.userId })
      .from(userRegions)
      .where(
        and(
          eq(userRegions.userId, operatorId),
          eq(userRegions.regionId, regionId),
        ),
      );
    return row !== undefined;
  }

  async fullName(tx: DbExecutor, userId: string): Promise<string | null> {
    const [row] = await tx
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId));
    return row?.fullName ?? null;
  }

  async storeName(tx: DbExecutor, taskId: string): Promise<string | null> {
    const [row] = await tx
      .select({ name: stores.name })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId));
    return row?.name ?? null;
  }

  /** Маркет в работе: статус, первый старт, назначение при свободном выборе. */
  async startTask(
    tx: DbExecutor,
    taskId: string,
    command: StartTaskCommand,
  ): Promise<void> {
    await tx
      .update(tasks)
      .set({
        status: command.status,
        startedAt: sql`coalesce(${tasks.startedAt}, ${command.at.toISOString()}::timestamptz)`,
        version: nextVersion,
        ...(command.selfPickBy === null
          ? {}
          : {
              operatorId: command.selfPickBy,
              assignmentKind: AssignmentKind.SelfPicked,
            }),
      })
      .where(eq(tasks.id, taskId));
  }
}
