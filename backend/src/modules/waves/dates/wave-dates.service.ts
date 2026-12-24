import { Injectable } from '@nestjs/common';
import { WaveStatus } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { AppConfigService } from '../../../config/app-config.service';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { WaveClosingRepository } from '../closing/wave-closing.repository';
import { WaveNotifier } from '../closing/wave-notifier';
import { addDays } from '../schedule/local-date';
import { localDateOf, startOfLocalDay } from '../schedule/time-zone';
import { collectionDaysUntil } from './wave-dates';

/**
 * Перенос срока идущей волны: дата окончания меняется, старт — нет. Задания, цены и статусы
 * остаются как есть; закрытую волну не продлить (409 `WAVE_CLOSED`).
 */
@Injectable()
export class WaveDatesService {
  constructor(
    private readonly repository: WaveClosingRepository,
    private readonly notifier: WaveNotifier,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async changeEnd(
    waveId: string,
    endDate: string,
    actor: ActorContext,
  ): Promise<void> {
    const timeZone = this.config.get('APP_TZ');
    const now = this.clock.now();
    const changed = await this.repository.transaction(async (tx) => {
      const wave = await this.repository.lockWave(tx, waveId);
      if (wave === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      // Срок мог истечь, а планировщик ещё не закрыл волну: продлевать уже нельзя.
      if (wave.status === WaveStatus.Closed || wave.endsAt <= now) {
        throw new DomainException(ErrorCode.WAVE_CLOSED);
      }
      const start = localDateOf(wave.startsAt, timeZone);
      const days = collectionDaysUntil(
        endDate,
        start,
        localDateOf(now, timeZone),
      );
      const endsAt = startOfLocalDay(addDays(start, days), timeZone);
      if (endsAt.getTime() === wave.endsAt.getTime()) {
        return false;
      }
      await this.repository.setEndsAt(tx, waveId, endsAt, actor.actorId);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Waves,
          entityId: waveId,
          action: AuditAction.Update,
          diff: {
            ends_at: {
              old: wave.endsAt.toISOString(),
              new: endsAt.toISOString(),
            },
          },
        },
        tx,
      );
      return true;
    });
    if (changed) {
      await this.notifier.waveRescheduled(waveId, now);
    }
  }
}
