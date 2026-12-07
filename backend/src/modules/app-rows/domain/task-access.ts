import { WaveStatus } from '../../../common/enums';

export interface TaskViewFacts {
  operatorId: string;
  /** Маркет взят этим оператором (активная блокировка). */
  lockIsMine: boolean;
  /** Назначенный оператор задания; null — свободный маркет. */
  assignedOperatorId: string | null;
  taskRegionId: string;
  waveStatus: WaveStatus;
  /** Параметр `free_store_choice_enabled`. */
  freeChoiceEnabled: boolean;
  operatorRegionIds: readonly string[];
}

/**
 * Кто видит строки задания (`GET /app/tasks/{id}/rows`), иначе 403 `TASK_NOT_AVAILABLE`:
 * 1) держатель активной блокировки; 2) назначенный оператор (в т.ч. после истечения
 * блокировки — посмотреть, что внесено, и взять снова); 3) при свободном выборе — любой
 * оператор региона задания, если маркет никому не назначен и волна активна.
 * Чтение активностью не считается и блокировку не продлевает.
 */
export function canViewTask(facts: TaskViewFacts): boolean {
  if (facts.lockIsMine || facts.assignedOperatorId === facts.operatorId) {
    return true;
  }
  return (
    facts.freeChoiceEnabled &&
    facts.assignedOperatorId === null &&
    facts.waveStatus === WaveStatus.Active &&
    facts.operatorRegionIds.includes(facts.taskRegionId)
  );
}
