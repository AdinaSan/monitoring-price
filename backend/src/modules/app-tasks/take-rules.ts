import { AssignmentKind } from '../../common/enums';
import type { TaskForTake } from './task-take.repository';

/**
 * Свободный маркет для взятия: без назначения офисом или взятый сам (`self_picked`) — занятость
 * такого маркета показывает блокировка (409 `TASK_LOCKED`, экран «Занят»), а не 403.
 */
export function isFreeForTake(task: TaskForTake): boolean {
  return (
    task.operatorId === null ||
    task.assignmentKind === AssignmentKind.SelfPicked
  );
}
