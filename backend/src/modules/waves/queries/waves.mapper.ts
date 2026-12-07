import { MarketStatus } from '../../../common/enums';
import type { Wave, WaveStatusCounts } from '../dto/wave.dto';
import type { WaveTask } from '../dto/wave-task.dto';
import type {
  RowCounts,
  WaveTasksQueryRepository,
} from './wave-tasks-query.repository';
import type { WaveRecord } from './waves-query.repository';

type TaskListRow = Awaited<
  ReturnType<WaveTasksQueryRepository['list']>
>['rows'][number];

const NO_ROWS: RowCounts = { total: 0, marked: 0 };

export function toStatusCounts(
  byStatus: ReadonlyMap<MarketStatus, number> | undefined,
): WaveStatusCounts {
  const of = (status: MarketStatus) => byStatus?.get(status) ?? 0;
  const counts = {
    not_started: of(MarketStatus.NotStarted),
    in_progress: of(MarketStatus.InProgress),
    collected: of(MarketStatus.Collected),
    rework: of(MarketStatus.Rework),
    approved: of(MarketStatus.Approved),
    not_collected: of(MarketStatus.NotCollected),
  };
  return {
    total: Object.values(counts).reduce((sum, value) => sum + value, 0),
    ...counts,
  };
}

export function toWave(record: WaveRecord, counts: WaveStatusCounts): Wave {
  const { wave } = record;
  return {
    id: wave.id,
    basket: record.basket,
    basket_version: { id: wave.basketVersionId, version: record.version },
    iso_year: wave.isoYear,
    number: wave.number,
    starts_at: wave.startsAt.toISOString(),
    ends_at: wave.endsAt.toISOString(),
    weights_frozen_at: wave.weightsFrozenAt.toISOString(),
    status: wave.status,
    close_reason: wave.closeReason,
    closed_at: wave.closedAt?.toISOString() ?? null,
    closed_by:
      wave.closedBy === null || record.closedByName === null
        ? null
        : { id: wave.closedBy, full_name: record.closedByName },
    counts,
    unapproved: counts.total - counts.approved,
  };
}

export function toWaveTask(
  row: TaskListRow,
  rows: RowCounts | undefined,
): WaveTask {
  const { task, store, chain, region } = row;
  const counted = rows ?? NO_ROWS;
  return {
    id: task.id,
    store: {
      id: store.id,
      name: store.name,
      address: store.address,
      chain: { id: chain.id, name: chain.name, kind: chain.kind },
    },
    region: {
      id: region.id,
      name_ru: region.nameRu,
      name_uz: region.nameUz,
      name_en: region.nameEn,
    },
    operator:
      task.operatorId === null || row.operatorName === null
        ? null
        : { id: task.operatorId, full_name: row.operatorName },
    assignment_kind: task.assignmentKind,
    status: task.status,
    rows_total: counted.total,
    rows_marked: counted.marked,
    started_at: task.startedAt?.toISOString() ?? null,
    collected_at: task.collectedAt?.toISOString() ?? null,
    approved_at: task.approvedAt?.toISOString() ?? null,
    version: task.version,
  };
}
