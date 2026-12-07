import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { AssignmentKind } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { taskLocks, tasks, userRegions, users } from '../../database/schema';

export interface TaskAudience {
  assigneeId: string | null;
  assignmentKind: AssignmentKind | null;
  lockHolderId: string | null;
}

/** Адресаты событий SSE: кто назначен на маркет и кто его держит; регионы оператора. */
export function isFreeTask(audience: TaskAudience): boolean {
  return (
    audience.assigneeId === null ||
    audience.assignmentKind === AssignmentKind.SelfPicked
  );
}

@Injectable()
export class RealtimeAudienceRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async taskAudience(taskId: string): Promise<TaskAudience | undefined> {
    const holder = this.db
      .select({ lockedBy: taskLocks.lockedBy })
      .from(taskLocks)
      .where(and(eq(taskLocks.taskId, tasks.id), isNull(taskLocks.releasedAt)))
      .limit(1);
    const [row] = await this.db
      .select({
        assigneeId: tasks.operatorId,
        assignmentKind: tasks.assignmentKind,
        lockHolderId: sql<string | null>`(${holder})`,
      })
      .from(tasks)
      .where(eq(tasks.id, taskId));
    return row;
  }

  async fullName(userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId));
    return row?.fullName ?? null;
  }

  async regionIdsOf(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, userId));
    return rows.map((row) => row.regionId);
  }
}
