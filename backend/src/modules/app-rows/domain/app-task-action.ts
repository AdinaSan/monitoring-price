import { AssignmentKind, MarketStatus } from '../../../common/enums';

/** Как задание попало к оператору (поле `assignment` в `AppTask`). */
export enum AppTaskAssignment {
  Permanent = 'permanent',
  OneTime = 'one_time',
  Free = 'free',
}

/** Кнопка на карточке задания (макет Tasks). */
export enum AppTaskAction {
  Start = 'start',
  Continue = 'continue',
  Fix = 'fix',
  Open = 'open',
  Busy = 'busy',
}

export function toAppTaskAssignment(
  kind: AssignmentKind | null,
): AppTaskAssignment {
  switch (kind) {
    case AssignmentKind.Permanent:
    case AssignmentKind.Basket:
      return AppTaskAssignment.Permanent;
    case AssignmentKind.OneTime:
      return AppTaskAssignment.OneTime;
    default:
      return AppTaskAssignment.Free;
  }
}

/**
 * Кнопка карточки: занят другим — `busy`; на доработке — `fix`; взят мной или в работе —
 * `continue`; не начат — `start`; собрано, утверждено, не собрано — `open` (просмотр).
 */
export function appTaskAction(
  status: MarketStatus,
  lock: { isMine: boolean } | null,
): AppTaskAction {
  if (lock !== null && !lock.isMine) {
    return AppTaskAction.Busy;
  }
  if (status === MarketStatus.Rework) {
    return AppTaskAction.Fix;
  }
  if (lock !== null || status === MarketStatus.InProgress) {
    return AppTaskAction.Continue;
  }
  return status === MarketStatus.NotStarted
    ? AppTaskAction.Start
    : AppTaskAction.Open;
}
