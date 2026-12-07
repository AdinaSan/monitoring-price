import type { RegionScope } from '../access/region-scope';
import { RealtimeEventName, SseSubjectKind } from './realtime.constants';
import type { RealtimeEnvelope } from './realtime-envelope';

export interface OperatorSubject {
  kind: SseSubjectKind.Operator;
  operatorId: string;
  regionIds: ReadonlySet<string>;
}

export interface OfficeSubject {
  kind: SseSubjectKind.Office;
  scope: RegionScope;
}

export type SseSubject = OperatorSubject | OfficeSubject;

/** События блокировки свободного маркета видят все операторы региона (кнопка «Занят»). */
const REGION_BROADCAST_EVENTS: ReadonlySet<RealtimeEventName> = new Set([
  RealtimeEventName.TaskLocked,
  RealtimeEventName.TaskReleased,
]);

/**
 * Кому событие (контракт realtime-events.md): офису — по своим регионам; оператору — по своим
 * заданиям (назначен или держит блокировку, в т.ч. только что снятую), а `task.locked` /
 * `task.released` свободного маркета — всем операторам региона.
 */
export function canReceive(
  subject: SseSubject,
  envelope: RealtimeEnvelope,
): boolean {
  const { audience } = envelope;
  if (subject.kind === SseSubjectKind.Office) {
    return subject.scope.includes(audience.regionId);
  }
  if (audience.operatorIds.includes(subject.operatorId)) {
    return true;
  }
  return (
    REGION_BROADCAST_EVENTS.has(envelope.event) &&
    audience.freeTask &&
    subject.regionIds.has(audience.regionId)
  );
}
