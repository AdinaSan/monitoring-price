import { reportError } from '../../../common/monitoring/error-reporting';
import { Injectable, Logger } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { Clock } from '../../../common/time/clock';
import { DeadlineProcessor } from '../closing/deadline-processor.service';
import {
  GenerationTrigger,
  WaveGenerator,
} from '../generation/wave-generator.service';
import { WavePlanner } from '../planning/wave-planner.service';
import type {
  SchedulerTickResult,
  TickFailure,
  TickSkipped,
} from './scheduler-tick.dto';

const BASKET_TARGET = 'basket';
const WAVE_TARGET = 'wave';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Один тик планировщика (BE-2.07, BE-2.14): создать волны, которым пора, и закрыть волны
 * с наступившим сроком. Вызывается задачей BullMQ по расписанию и вручную суперадмином
 * (`POST /admin/queues/scheduler/run`); без Redis работает так же. Повторный тик безопасен.
 * Доменные отказы (нечего собирать, нет версии) — `skipped`, прочие ошибки — `failed`.
 */
@Injectable()
export class SchedulerTickService {
  private readonly logger = new Logger(SchedulerTickService.name);

  constructor(
    private readonly planner: WavePlanner,
    private readonly generator: WaveGenerator,
    private readonly deadline: DeadlineProcessor,
    private readonly clock: Clock,
  ) {}

  async run(): Promise<SchedulerTickResult> {
    const now = this.clock.now();
    const result: SchedulerTickResult = {
      at: now.toISOString(),
      created: [],
      skipped: [],
      closed: [],
      failed: [],
    };
    for (const due of await this.planner.due(now)) {
      try {
        const wave = await this.generator.generate({
          basketId: due.basketId,
          window: due.window,
          trigger: GenerationTrigger.Schedule,
          actor: null,
        });
        if (wave.created) {
          result.created.push({
            basket_code: due.code,
            wave_id: wave.waveId,
            iso_year: due.window.isoYear,
            number: due.window.week,
            tasks: wave.tasks,
            rows: wave.rows,
          });
        }
      } catch (error: unknown) {
        this.recordFailure(
          error,
          `${BASKET_TARGET}:${due.code}`,
          due.code,
          result,
        );
      }
    }
    const deadline = await this.deadline.process(now);
    result.closed = deadline.closed.map((wave) => ({
      wave_id: wave.waveId,
      reason: wave.reason,
      not_collected: wave.notCollected,
      auto_finished: wave.autoFinished,
    }));
    result.failed.push(
      ...deadline.failed.map((failure): TickFailure => ({
        target: `${WAVE_TARGET}:${failure.waveId}`,
        message: messageOf(failure.error),
      })),
    );
    return result;
  }

  private recordFailure(
    error: unknown,
    target: string,
    basketCode: string,
    result: SchedulerTickResult,
  ): void {
    if (error instanceof DomainException) {
      const skipped: TickSkipped = {
        basket_code: basketCode,
        code: error.code,
      };
      this.logger.warn(`Wave skipped for ${basketCode}: ${error.code}`);
      result.skipped.push(skipped);
      return;
    }
    this.logger.error(error, `Wave generation failed for ${basketCode}`);
    reportError(error, { job: 'wave_generation', basket: basketCode });
    result.failed.push({ target, message: messageOf(error) });
  }
}
