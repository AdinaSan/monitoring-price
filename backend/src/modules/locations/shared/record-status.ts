import { type SQL, isNotNull, isNull } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { z } from 'zod';

/** Фильтр списка по архивности записи. */
export enum RecordStatus {
  Active = 'active',
  Archived = 'archived',
  All = 'all',
}

export const RecordStatusQuerySchema = z
  .enum(RecordStatus)
  .default(RecordStatus.Active)
  .meta({
    description:
      'Архивность: `active` — действующие (по умолчанию), `archived` — только архивные, `all` — все. Архивные видит только суперадмин (`settings.manage`), иначе 403 `FORBIDDEN`.',
    example: RecordStatus.Active,
  });

/** Условие WHERE по `archived_at`; `undefined` — без ограничения. */
export function statusCondition(
  archivedAt: PgColumn,
  status: RecordStatus,
): SQL | undefined {
  switch (status) {
    case RecordStatus.Active:
      return isNull(archivedAt);
    case RecordStatus.Archived:
      return isNotNull(archivedAt);
    case RecordStatus.All:
      return undefined;
  }
}
