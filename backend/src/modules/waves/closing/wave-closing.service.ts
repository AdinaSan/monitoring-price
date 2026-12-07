import { Injectable, Logger } from '@nestjs/common';
import { WaveCloseReason, WaveStatus } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { WaveClosingRepository } from './wave-closing.repository';
import { WaveNotifier } from './wave-notifier';

export interface ClosedWave {
  waveId: string;
  reason: WaveCloseReason;
  /** Заданий «Не начат» → «Не собрано». */
  notCollected: number;
  /** Заданий «В работе» → «Собрано» (автозавершение). */
  autoFinished: number;
}

/**
 * Закрытие волны (BE-2.14, Q-08) — по сроку (DeadlineProcessor) или досрочно менеджером.
 * Одна транзакция с блокировкой строки волны: «Не начат» → «Не собрано», «В работе» →
 * «Собрано» со снятием блокировки, волна → `closed` с причиной, аудит. «Собрано»,
 * «На доработке» и «Утверждено» не меняются: проверка и утверждение после срока продолжаются.
 * Уведомления операторам и доменные события (SSE) — после коммита.
 */
@Injectable()
export class WaveClosingService {
  private readonly logger = new Logger(WaveClosingService.name);

  constructor(
    private readonly repository: WaveClosingRepository,
    private readonly notifier: WaveNotifier,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** Досрочное закрытие: 404 — нет волны, 409 `WAVE_CLOSED` — уже закрыта. */
  async closeManually(
    waveId: string,
    actor: ActorContext,
  ): Promise<ClosedWave> {
    const closed = await this.close(waveId, WaveCloseReason.Manual, actor);
    if (closed === null) {
      throw new DomainException(ErrorCode.WAVE_CLOSED);
    }
    return closed;
  }

  /** Закрытие по сроку; null — волну уже закрыли (гонка с ручным закрытием или другим тиком). */
  closeByDeadline(waveId: string): Promise<ClosedWave | null> {
    return this.close(waveId, WaveCloseReason.Deadline, null);
  }

  private async close(
    waveId: string,
    reason: WaveCloseReason,
    actor: ActorContext | null,
  ): Promise<ClosedWave | null> {
    const at = this.clock.now();
    const result = await this.repository.transaction(async (tx) => {
      const wave = await this.repository.lockWave(tx, waveId);
      if (wave === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (wave.status === WaveStatus.Closed) {
        return null;
      }
      const notCollected = await this.repository.markNotCollected(tx, waveId);
      const { finished, released } = await this.repository.autoFinish(
        tx,
        waveId,
        at,
      );
      await this.repository.closeWave(tx, waveId, {
        at,
        reason,
        closedBy: actor?.actorId ?? null,
      });
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Waves,
          entityId: waveId,
          action: AuditAction.Close,
          diff: {
            status: { from: wave.status, to: WaveStatus.Closed },
            close_reason: reason,
            ends_at: wave.endsAt.toISOString(),
            not_collected: notCollected.length,
            auto_finished: finished.length,
          },
        },
        tx,
      );
      return { waveId, notCollected, finished, released };
    });
    if (result === null) {
      return null;
    }
    await this.notifier.waveClosed(result, at);
    this.logger.log(
      `Wave ${waveId} closed (${reason}): ${result.notCollected.length} not collected, ${result.finished.length} auto-finished`,
    );
    return {
      waveId,
      reason,
      notCollected: result.notCollected.length,
      autoFinished: result.finished.length,
    };
  }
}
