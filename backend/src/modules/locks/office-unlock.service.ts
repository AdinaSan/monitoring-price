import { Injectable } from '@nestjs/common';
import { LockReleaseReason } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { LockReleaser, releaseEvents } from './lock-releaser.service';
import { TaskLocksRepository } from './task-locks.repository';

/**
 * Снятие блокировки офисом (ТЗ §5 «Сейчас в маркетах» → «Снять блокировку», §7 правило 1).
 * Регион маркета — в зоне видимости сотрудника (иначе 403). Одна транзакция: блокировка
 * закрывается с причиной `unlocked_by_office` и автором, аудит. Нет активной блокировки —
 * ничего не делается (повтор безопасен). События SSE — после коммита.
 */
@Injectable()
export class OfficeUnlockService {
  constructor(
    private readonly repository: TaskLocksRepository,
    private readonly releaser: LockReleaser,
    private readonly audit: AuditService,
    private readonly events: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async unlock(
    taskId: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<void> {
    const at = this.clock.now();
    const released = await this.repository.transaction(async (tx) => {
      const task = await this.repository.taskForRelease(tx, taskId);
      if (task === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      scope.assertRegion(task.regionId);
      const lock = await this.repository.activeForTask(tx, taskId);
      if (lock === undefined) {
        return null;
      }
      const result = await this.releaser.release(tx, lock, {
        at,
        reason: LockReleaseReason.UnlockedByOffice,
        by: actor.actorId,
      });
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.TaskLocks,
          entityId: lock.id,
          action: AuditAction.Unlock,
          diff: {
            task_id: taskId,
            locked_by: lock.lockedBy,
            locked_at: lock.lockedAt.toISOString(),
            expires_at: lock.expiresAt.toISOString(),
            release_reason: LockReleaseReason.UnlockedByOffice,
          },
        },
        tx,
      );
      return result;
    });
    if (released !== null) {
      await this.events.publish(...releaseEvents(released, at.toISOString()));
    }
  }
}
