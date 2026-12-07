import { reportError } from '../../../common/monitoring/error-reporting';
import { Injectable, Logger } from '@nestjs/common';
import { type ClosedWave, WaveClosingService } from './wave-closing.service';
import { WaveClosingRepository } from './wave-closing.repository';

export interface DeadlineFailure {
  waveId: string;
  error: unknown;
}

export interface DeadlineResult {
  closed: ClosedWave[];
  failed: DeadlineFailure[];
}

/**
 * Срок сбора (BE-2.14): закрывает все активные волны, у которых `ends_at` наступил к `now`.
 * Каждая волна — своя транзакция: сбой одной не мешает остальным; повторный запуск
 * безопасен (закрытые волны пропускаются).
 */
@Injectable()
export class DeadlineProcessor {
  private readonly logger = new Logger(DeadlineProcessor.name);

  constructor(
    private readonly repository: WaveClosingRepository,
    private readonly closing: WaveClosingService,
  ) {}

  async process(now: Date): Promise<DeadlineResult> {
    const result: DeadlineResult = { closed: [], failed: [] };
    for (const waveId of await this.repository.expiredWaveIds(now)) {
      try {
        const closed = await this.closing.closeByDeadline(waveId);
        if (closed !== null) {
          result.closed.push(closed);
        }
      } catch (error: unknown) {
        this.logger.error(error, `Wave ${waveId} deadline close failed`);
        reportError(error, { job: 'wave_deadline', wave_id: waveId });
        result.failed.push({ waveId, error });
      }
    }
    return result;
  }
}
