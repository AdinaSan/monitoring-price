import { Injectable } from '@nestjs/common';
import { ChangeSource, RowStatus } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { IdempotencyService } from '../../../common/idempotency/idempotency.service';
import { Clock } from '../../../common/time/clock';
import { type AppRow, AppRowSchema } from '../dto/app-row.dto';
import type { UpdateRowRequest } from '../dto/update-row.dto';
import { RowWriteRepository } from '../writes/row-write.repository';
import { TaskLockRepository } from '../writes/task-lock.repository';
import { CollectionSettingsService } from './collection-settings.service';
import { RowEntryWriter } from './row-entry-writer';

/** Логический запрос `PATCH /app/rows/{id}` для ключа идемпотентности (общий с офлайн-синхронизацией). */
export function rowPatchRequest(
  operatorId: string,
  rowId: string,
  body: UpdateRowRequest,
  key: string,
) {
  return {
    userId: operatorId,
    key,
    method: 'PATCH',
    path: `/app/rows/${rowId}`,
    body,
  };
}

/**
 * Сохранение строки оператором (`PATCH /app/rows/{id}`; BE-3.05, BE-3.06, BE-3.08, BE-3.09).
 * Одна транзакция: строка под `FOR UPDATE` → блокировка маркета моя (продлевается) →
 * не «Проверено офисом» → версия совпала → запись через `RowEntryWriter`.
 * События — после коммита; повтор по ключу — без них.
 */
@Injectable()
export class RowUpdateService {
  constructor(
    private readonly writes: RowWriteRepository,
    private readonly locks: TaskLockRepository,
    private readonly writer: RowEntryWriter,
    private readonly settings: CollectionSettingsService,
    private readonly idempotency: IdempotencyService,
    private readonly clock: Clock,
  ) {}

  async update(
    operatorId: string,
    rowId: string,
    body: UpdateRowRequest,
    key: string,
  ): Promise<AppRow> {
    const settings = await this.settings.load();
    return this.idempotency.execute(
      rowPatchRequest(operatorId, rowId, body, key),
      AppRowSchema,
      async (tx) => {
        const now = this.clock.now();
        const locked = await this.writes.lockRow(tx, rowId);
        if (locked === undefined) {
          throw new DomainException(ErrorCode.NOT_FOUND);
        }
        await this.locks.assertAndTouch(tx, {
          taskId: locked.task.id,
          operatorId,
          now,
          timeoutMs: settings.lockTimeoutMs,
        });
        if (locked.row.status === RowStatus.OfficeChecked) {
          throw new DomainException(ErrorCode.ROW_LOCKED_BY_OFFICE, {
            row_id: rowId,
          });
        }
        if (locked.row.version !== body.version) {
          throw new DomainException(ErrorCode.ROW_VERSION_CONFLICT, {
            row: await this.writer.present(tx, locked, true),
          });
        }
        return this.writer.apply(tx, locked, body, {
          operatorId,
          now,
          settings,
          source: ChangeSource.MiniApp,
          lockIsMine: true,
        });
      },
    );
  }
}
