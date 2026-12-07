import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { taskRows } from '../../database/schema';
import type { ReviewRowState } from './dto/review-actions.dto';
import type { RowReviewBlock } from './review.enums';

/** Строка в ответе действия офиса. */
export function stateOf(row: typeof taskRows.$inferSelect): ReviewRowState {
  return {
    id: row.id,
    task_id: row.taskId,
    status: row.status,
    version: row.version,
    shelf_price: row.shelfPrice,
    regular_price: row.regularPrice,
    reviewed_at: row.reviewedAt?.toISOString() ?? null,
  };
}

export function raise(block: RowReviewBlock | null): void {
  if (block !== null) {
    throw new DomainException(ErrorCode.CONFLICT, { reason: block });
  }
}
