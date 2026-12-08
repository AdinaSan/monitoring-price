import { Injectable } from '@nestjs/common';
import { ImportRowAction } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import { AppConfigService } from '../../config/app-config.service';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { parseLocalDate } from '../dashboard/domain/collection-days';
import { ImportSessionsService } from '../imports/import-sessions.service';
import type { ImportSessionView } from '../imports/import-spec';
import { startOfLocalDay } from '../waves/schedule/time-zone';
import { HistoryConflict } from './history-import.constants';
import {
  HISTORY_IMPORT,
  type HistoryDetails,
  type HistoryResult,
} from './history-import.kind';
import {
  type BasketWeek,
  HistoryWavesRepository,
  type NewHistoryRow,
} from './history-waves.repository';

/** Ограничение уникальности «корзина × регион × неделя» прошлых волн. */
const WEEK_UNIQUE = 'history_waves_basket_region_week_uq';

/**
 * Применение загрузки прошлой волны (BE-11.04): под блокировкой сессии проверяет, что неделя
 * свободна, и пишет волну со строками «SKU × конкурент» (найденные и нет — для «N из M»).
 */
@Injectable()
export class HistoryApplier {
  constructor(
    private readonly repository: HistoryWavesRepository,
    private readonly sessions: ImportSessionsService,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
  ) {}

  /** 409 `CONFLICT`: неделя занята прошлой или собранной волной корзины. */
  async assertWeekFree(
    week: BasketWeek & { regionId: string },
    executor?: DbExecutor,
  ): Promise<void> {
    if (await this.repository.historyTaken(week, executor)) {
      throw conflict(HistoryConflict.HistoryWaveExists);
    }
    if (await this.repository.collectedTaken(week, executor)) {
      throw conflict(HistoryConflict.CollectedWaveExists);
    }
  }

  async apply(
    view: ImportSessionView<HistoryDetails, HistoryResult>,
    actor: ActorContext,
  ): Promise<void> {
    const details = view.details;
    const week = {
      basketId: details.basket_id,
      regionId: details.region_id,
      isoYear: details.iso_year,
      number: details.number,
    };
    try {
      await this.repository.transaction(async (tx) => {
        if (await this.sessions.lockForApply(tx, view.id)) return;
        await this.assertWeekFree(week, tx);
        const rows = await this.rowsOf(view.id, tx);
        const historyWaveId = await this.repository.insert(
          tx,
          {
            ...week,
            startsAt: startOfLocalDay(
              parseLocalDate(details.wave_date),
              this.config.get('APP_TZ'),
            ),
            fileName: view.fileName,
            importSessionId: view.id,
            createdBy: actor.actorId,
            updatedBy: actor.actorId,
          },
          rows,
        );
        const result: HistoryResult = {
          history_wave_id: historyWaveId,
          skus: new Set(rows.map((row) => row.skuId)).size,
          prices_found: rows.filter((row) => row.competitorPrice != null)
            .length,
          prices_total: rows.length,
        };
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.HistoryWaves,
            entityId: historyWaveId,
            action: AuditAction.Import,
            diff: { ...result, file_name: view.fileName, ...week },
          },
          tx,
        );
        await this.sessions.markApplied(
          tx,
          HISTORY_IMPORT,
          view.id,
          result,
          actor,
        );
      });
    } catch (error: unknown) {
      if (uniqueViolationConstraint(error) === WEEK_UNIQUE) {
        throw conflict(HistoryConflict.HistoryWaveExists);
      }
      throw error;
    }
  }

  private async rowsOf(
    sessionId: string,
    tx: DbExecutor,
  ): Promise<Omit<NewHistoryRow, 'historyWaveId'>[]> {
    const rows = await this.sessions.rows(HISTORY_IMPORT, sessionId, tx);
    return rows.flatMap(({ action, values }) => {
      const skuId = values.sku_id;
      if (action !== ImportRowAction.Create || skuId === null) return [];
      return values.prices.map((price) => ({
        skuId,
        chainId: price.chain_id,
        ourPrice: values.our_price,
        salesQty: values.sales_volume ?? 0,
        competitorPrice: price.price,
      }));
    });
  }
}

function conflict(reason: HistoryConflict): DomainException {
  return new DomainException(ErrorCode.CONFLICT, { reason });
}
