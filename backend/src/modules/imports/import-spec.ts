import type { z } from 'zod';
import type { ImportKind } from '../../common/enums';
import type { StoredImportSummary } from './dto/import-session.dto';
import type { ImportSessionRecord } from './import-sessions.repository';

/**
 * Вид загрузки: схемы значений строки (`values`), данных сессии (`details`) и итога
 * применения (`result`) — хранятся в jsonb и валидируются при записи и чтении.
 */
export interface ImportSpec<V, D, R> {
  readonly kind: ImportKind;
  readonly values: z.ZodType<V>;
  readonly details: z.ZodType<D>;
  readonly result: z.ZodType<R>;
}

/** Сессия с разобранными jsonb-полями. */
export type ImportSessionView<D, R> = Omit<
  ImportSessionRecord,
  'summary' | 'details' | 'result'
> & {
  readonly summary: StoredImportSummary;
  readonly details: D;
  readonly result: R | null;
};
