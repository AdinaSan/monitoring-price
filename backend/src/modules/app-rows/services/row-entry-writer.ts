import { Injectable } from '@nestjs/common';
import {
  type ChangeSource,
  MarketStatus,
  RowEventAction,
} from '../../../common/enums';
import {
  fieldError,
  validationFailed,
} from '../../../common/errors/field-errors';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import type { DomainEvent } from '../../../common/events/domain-events';
import type { IdempotentOutcome } from '../../../common/idempotency/idempotency.service';
import type { DbExecutor } from '../../../database/database.types';
import { RowHistoryService } from '../../row-history/row-history.service';
import type { RowState } from '../../row-history/row-snapshot';
import { rowChanged, taskChanged } from '../domain/collection-events';
import { NO_OFFICE_FEEDBACK } from '../domain/office-feedback';
import { entryFromRequest, ourPackOf } from '../domain/entry-from-request';
import { enteredRowState } from '../domain/row-entry';
import type { AppRow } from '../dto/app-row.dto';
import type { UpdateRowRequest } from '../dto/update-row.dto';
import { toAppRow } from '../presenters/app-row.mapper';
import { RowPhotosView } from '../presenters/row-photos';
import { OfficeFeedbackRepository } from '../queries/office-feedback.repository';
import { OurPricesRepository } from '../queries/our-prices.repository';
import {
  type PreviousPrice,
  PreviousPricesRepository,
} from '../queries/previous-prices.repository';
import { RowWriteRepository } from '../writes/row-write.repository';
import type { CollectionSettings } from './collection-settings.service';

export type LockedRow = NonNullable<
  Awaited<ReturnType<RowWriteRepository['lockRow']>>
>;

export interface EntryContext {
  operatorId: string;
  now: Date;
  settings: CollectionSettings;
  source: ChangeSource;
  /** Когда внесено на телефоне (офлайн-очередь). */
  enteredAt?: Date;
  /** Блокировка маркета у этого оператора (для `AppRow.lock_is_mine`). */
  lockIsMine: boolean;
}

/** Вычисленное новое состояние строки до записи. */
export interface ProposedEntry {
  state: RowState;
  previous: PreviousPrice | null;
}

/**
 * Запись ввода оператора в строку (BE-3.05, BE-4.01–4.03, BE-4.06): состояние с предупреждениями,
 * UPDATE с версией, история, «Не начат» → «В работе», события после коммита.
 * Общая для `PATCH /app/rows/{id}` и офлайн-синхронизации; проверки блокировки — у вызывающего.
 */
@Injectable()
export class RowEntryWriter {
  constructor(
    private readonly writes: RowWriteRepository,
    private readonly previous: PreviousPricesRepository,
    private readonly ourPrices: OurPricesRepository,
    private readonly history: RowHistoryService,
    private readonly events: DomainEventBus,
    private readonly photos: RowPhotosView,
    private readonly office: OfficeFeedbackRepository,
  ) {}

  /** Новое состояние строки по запросу; 422 — неверные данные (базар не в базаре, скрытое промо). */
  async propose(
    tx: DbExecutor,
    locked: LockedRow,
    body: UpdateRowRequest,
    settings: CollectionSettings,
  ): Promise<ProposedEntry> {
    const previous =
      (await this.previous.forRows([locked.row.id], tx)).get(locked.row.id) ??
      null;
    const entry = entryFromRequest(body, locked.storeKind);
    const promoTypeId = entry.promo?.typeId ?? null;
    if (
      promoTypeId !== null &&
      !(await this.writes.promoTypeUsable(tx, promoTypeId))
    ) {
      throw validationFailed([
        fieldError('promo.type_id', 'unknown or hidden promo type'),
      ]);
    }
    const state = enteredRowState(
      locked.row,
      entry,
      {
        previousShelfPrice: previous?.shelfPrice ?? null,
        ourPrice: await this.ourPrices.forRow(tx, locked.row.id),
      },
      settings.thresholds,
      ourPackOf(locked.sku),
    );
    return { state, previous };
  }

  async apply(
    tx: DbExecutor,
    locked: LockedRow,
    body: UpdateRowRequest,
    context: EntryContext,
  ): Promise<IdempotentOutcome<AppRow>> {
    const { operatorId, now } = context;
    const { state, previous } = await this.propose(
      tx,
      locked,
      body,
      context.settings,
    );
    const row = await this.writes.update(tx, locked.row.id, {
      state,
      operatorId,
      now,
      enteredAt: context.enteredAt,
    });
    await this.history.record(tx, [
      {
        rowId: row.id,
        actorId: operatorId,
        action: RowEventAction.Enter,
        source: context.source,
        before: locked.row,
        after: row,
        rowVersion: row.version,
        at: now,
      },
    ]);
    const started = await this.writes.markInProgress(tx, locked.task.id, now);
    const events: DomainEvent[] = [rowChanged(locked.task, row, now)];
    if (started) {
      events.push(taskChanged(locked.task, MarketStatus.InProgress, now));
    }
    const photos = await this.photos.forRows([row.id], tx);
    return {
      response: toAppRow(
        { row, sku: locked.sku },
        {
          previous,
          office: NO_OFFICE_FEEDBACK,
          lockIsMine: context.lockIsMine,
          photos: photos.get(row.id) ?? [],
        },
      ),
      afterCommit: () => this.events.publish(...events),
    };
  }

  /** Строка как её видит оператор (ответ конфликта, результат синхронизации). */
  async present(
    tx: DbExecutor,
    locked: Pick<LockedRow, 'row' | 'sku'>,
    lockIsMine: boolean,
  ): Promise<AppRow> {
    const [previous, office, photos] = await Promise.all([
      this.previous.forRows([locked.row.id], tx),
      this.office.forRows([locked.row], tx),
      this.photos.forRows([locked.row.id], tx),
    ]);
    return toAppRow(locked, {
      previous: previous.get(locked.row.id) ?? null,
      office: office.get(locked.row.id) ?? NO_OFFICE_FEEDBACK,
      lockIsMine,
      photos: photos.get(locked.row.id) ?? [],
    });
  }
}
