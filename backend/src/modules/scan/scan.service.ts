import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { fieldError, validationFailed } from '../../common/errors/field-errors';
import { Clock } from '../../common/time/clock';
import { canViewTask } from '../app-rows/domain/task-access';
import { lockIsMine } from '../app-rows/presenters/app-task.mapper';
import { TaskHeaderRepository } from '../app-rows/queries/task-header.repository';
import { CollectionSettingsService } from '../app-rows/services/collection-settings.service';
import { TaskLockRepository } from '../app-rows/writes/task-lock.repository';
import { parseCanonicalEan } from './domain/ean';
import { findRowByEan, lookupScan } from './domain/scan-lookup';
import type { AnalogFields, TaskScanScope } from './entities/scan.entities';
import type {
  LinkAnalogResponse,
  ScanAnalog,
  ScanResult,
} from './dto/scan.dto';
import {
  SCAN_FIELD_PATH,
  ScanFieldError,
  ScanResultKind,
} from './scan.constants';
import { ScanRepository } from './scan.repository';

function toScanAnalog(fields: AnalogFields | null): ScanAnalog | null {
  if (fields === null) return null;
  return {
    brand: fields.brand,
    description: fields.description,
    pack_qty: fields.packQty,
    pack_unit: fields.packUnit,
  };
}

/**
 * Сканер штрихкода оператора (BE-7.02). Доступ к заданию — как у `GET /app/tasks/{id}/rows`
 * (`canViewTask`), но недоступное задание неотличимо от несуществующего: 404 `NOT_FOUND`
 * (контракт сканера). Чтение блокировку не продлевает; привязка — запись под блокировкой маркета.
 */
@Injectable()
export class ScanService {
  constructor(
    private readonly repository: ScanRepository,
    private readonly headers: TaskHeaderRepository,
    private readonly locks: TaskLockRepository,
    private readonly settings: CollectionSettingsService,
    private readonly clock: Clock,
  ) {}

  async scan(
    operatorId: string,
    taskId: string,
    rawEan: string,
  ): Promise<ScanResult> {
    const ean = this.canonicalOrFail(rawEan);
    const scope = await this.visibleScope(operatorId, taskId);
    const [rows, binding] = await Promise.all([
      this.repository.taskRows(taskId),
      this.repository.binding(ean, scope),
    ]);
    const found = lookupScan(ean, rows, binding);
    if (found.kind === ScanResultKind.NotFound) {
      return { result: found.kind, ean, row_id: null, analog: null };
    }
    if (found.kind === ScanResultKind.InBasket) {
      return { result: found.kind, ean, row_id: found.rowId, analog: null };
    }
    const analog =
      found.sourceRowId === null
        ? null
        : await this.repository.analogOfRow(found.sourceRowId);
    return {
      result: found.kind,
      ean,
      row_id: found.rowId,
      analog: toScanAnalog(analog),
    };
  }

  async linkAnalog(
    operatorId: string,
    taskId: string,
    rawEan: string,
    rowId: string,
  ): Promise<LinkAnalogResponse> {
    const ean = this.canonicalOrFail(rawEan);
    const scope = await this.visibleScope(operatorId, taskId);
    const { lockTimeoutMs } = await this.settings.load();
    await this.repository.transaction(async (tx) => {
      const now = this.clock.now();
      await this.locks.assertAndTouch(tx, {
        taskId,
        operatorId,
        now,
        timeoutMs: lockTimeoutMs,
      });
      const rows = await this.repository.taskRows(taskId, tx);
      const target = rows.find((row) => row.rowId === rowId);
      if (target === undefined) {
        throw validationFailed([
          fieldError(
            SCAN_FIELD_PATH.rowId,
            ScanFieldError.RowNotInTask,
            ScanFieldError.RowNotInTask,
          ),
        ]);
      }
      if (findRowByEan(rows, ean) !== undefined) {
        throw validationFailed([
          fieldError(
            SCAN_FIELD_PATH.ean,
            ScanFieldError.EanInBasket,
            ScanFieldError.EanInBasket,
          ),
        ]);
      }
      await this.repository.upsertBinding(tx, {
        ean,
        scope,
        skuId: target.skuId,
        sourceRowId: target.rowId,
        operatorId,
        now,
      });
    });
    return { row_id: rowId };
  }

  private canonicalOrFail(rawEan: string): string {
    const ean = parseCanonicalEan(rawEan);
    if (ean === null) {
      throw validationFailed([
        fieldError(
          SCAN_FIELD_PATH.ean,
          ScanFieldError.EanInvalid,
          ScanFieldError.EanInvalid,
        ),
      ]);
    }
    return ean;
  }

  /** Сеть и регион задания, если оно видно оператору; иначе 404 `NOT_FOUND`. */
  private async visibleScope(
    operatorId: string,
    taskId: string,
  ): Promise<TaskScanScope> {
    const now = this.clock.now();
    const [header, operator, freeChoiceEnabled, scope] = await Promise.all([
      this.headers.find(taskId),
      this.headers.operator(operatorId),
      this.settings.freeChoiceEnabled(),
      this.repository.scope(taskId),
    ]);
    const visible =
      header !== undefined &&
      canViewTask({
        operatorId,
        lockIsMine: lockIsMine(header, operatorId, now),
        assignedOperatorId: header.task.operatorId,
        taskRegionId: header.task.regionId,
        waveStatus: header.wave.status,
        freeChoiceEnabled,
        operatorRegionIds: operator.regionIds,
      });
    if (!visible || scope === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return scope;
  }
}
