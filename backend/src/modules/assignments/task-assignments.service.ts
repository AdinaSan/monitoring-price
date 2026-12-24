import { Injectable } from '@nestjs/common';
import { MarketStatus, WaveStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { TAKEABLE_STATUSES } from '../locks/locks.constants';
import type { TaskAssignment } from './dto/assignment.dto';
import { AssignmentsRepository, type TaskRow } from './assignments.repository';
import { AssignmentNotifier } from './assignment-notifier';
import { assertEligibleOperator } from './operator-eligibility';

/**
 * Разовое назначение на задание конкретной волны (BE-2.09, Q-06): перекрывает постоянное
 * закрепление только в этой волне. Менять можно, пока волна активна и маркет «Не начат»:
 * взятый в работу маркет заблокирован за оператором (ТЗ §7, правило 1).
 */
/**
 * «Не начат» — всегда; начатый или возвращённый на доработку — только если он свободен
 * (оператор ушёл в архив или освободил маркет): внесённые цены остаются, доделает другой.
 */
function canReassign(task: Pick<TaskRow, 'status' | 'operatorId'>): boolean {
  return (
    task.status === MarketStatus.NotStarted ||
    (task.operatorId === null && TAKEABLE_STATUSES.includes(task.status))
  );
}

@Injectable()
export class TaskAssignmentsService {
  constructor(
    private readonly repository: AssignmentsRepository,
    private readonly audit: AuditService,
    private readonly notifier: AssignmentNotifier,
  ) {}

  /** `operatorId = null` — снять назначение (маркет станет свободным в этой волне). */
  async set(
    taskId: string,
    operatorId: string | null,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<TaskAssignment> {
    const operator =
      operatorId === null
        ? undefined
        : await this.repository.operator(operatorId);
    const { task, changed } = await this.repository.transaction(async (tx) => {
      const locked = await this.repository.lockTask(tx, taskId);
      if (locked === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      scope.assertRegion(locked.task.regionId);
      if (locked.waveStatus === WaveStatus.Closed) {
        throw new DomainException(ErrorCode.WAVE_CLOSED);
      }
      if (!canReassign(locked.task)) {
        throw new DomainException(ErrorCode.TASK_ASSIGNMENT_CONFLICT, {
          status: locked.task.status,
          allowed: [MarketStatus.NotStarted],
        });
      }
      if (operatorId !== null) {
        assertEligibleOperator(operator, locked.task.regionId);
      }
      if (locked.task.operatorId === operatorId) {
        return { task: locked.task, changed: false };
      }
      const updated = await this.repository.setTaskOperator(
        tx,
        taskId,
        operatorId,
        actor.actorId,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Tasks,
          entityId: taskId,
          action:
            operatorId === null ? AuditAction.Unassign : AuditAction.Assign,
          diff: {
            wave_id: locked.task.waveId,
            store_id: locked.task.storeId,
            operator_id: { old: locked.task.operatorId, new: operatorId },
            assignment_kind: {
              old: locked.task.assignmentKind,
              new: updated.assignmentKind,
            },
          },
        },
        tx,
      );
      return { task: updated, changed: true };
    });
    if (changed) await this.notifier.assigned(operatorId, [task]);
    return this.present(task);
  }

  private async present(task: TaskRow): Promise<TaskAssignment> {
    const name = await this.repository.operatorName(task.operatorId);
    return {
      task_id: task.id,
      wave_id: task.waveId,
      store_id: task.storeId,
      status: task.status,
      operator:
        task.operatorId === null || name === null
          ? null
          : { id: task.operatorId, full_name: name },
      assignment_kind: task.assignmentKind,
      version: task.version,
    };
  }
}
