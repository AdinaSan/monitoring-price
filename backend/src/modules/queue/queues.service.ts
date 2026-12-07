import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { AppConfigService } from '../../config/app-config.service';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type { SchedulerTickResult } from '../waves/scheduler/scheduler-tick.dto';
import { SchedulerTickService } from '../waves/scheduler/scheduler-tick.service';
import type { QueueInfo, QueuesOverview } from './dto/queue.dto';
import {
  FAILED_JOBS_SHOWN,
  type QueueName,
  QueueState,
  SchedulerJobName,
} from './queue.constants';
import { QueueRuntime } from './queue-runtime.service';

const toIso = (ms: number | null | undefined) =>
  ms === null || ms === undefined ? null : new Date(ms).toISOString();

/** Панель очередей для суперадмина (BE-2.12) и ручной тик планировщика. */
@Injectable()
export class QueuesService {
  constructor(
    private readonly runtime: QueueRuntime,
    private readonly tick: SchedulerTickService,
    private readonly config: AppConfigService,
    private readonly audit: AuditService,
  ) {}

  async overview(): Promise<QueuesOverview> {
    return {
      state: this.runtime.state,
      tick_every_ms: this.config.get('SCHEDULER_TICK_EVERY_MS'),
      queues: await Promise.all(
        this.runtime.queueNames.map((name) => this.info(name)),
      ),
    };
  }

  async retry(
    name: QueueName,
    jobId: string,
    actor: ActorContext,
  ): Promise<void> {
    const queue = this.requireRunning(name);
    const job = await queue.getJob(jobId);
    if (job === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (!(await job.isFailed())) {
      throw new DomainException(ErrorCode.QUEUE_JOB_NOT_FAILED, {
        state: await job.getState(),
      });
    }
    await job.retry();
    await this.audit.record({
      actor,
      entity: AuditEntity.QueueJobs,
      entityId: null,
      action: AuditAction.Retry,
      diff: { queue: name, job_id: jobId },
    });
  }

  /** Тик в этом процессе, без Redis: создать волны по расписанию и закрыть просроченные. */
  async runTick(actor: ActorContext): Promise<SchedulerTickResult> {
    const result = await this.tick.run();
    await this.audit.record({
      actor,
      entity: AuditEntity.QueueJobs,
      entityId: null,
      action: AuditAction.Run,
      diff: {
        job: SchedulerJobName.Tick,
        created: result.created.length,
        closed: result.closed.length,
        failed: result.failed.length,
      },
    });
    return result;
  }

  private async info(name: QueueName): Promise<QueueInfo> {
    const queue = this.runtime.queue(name);
    if (queue === undefined) {
      return { name, counts: null, schedulers: [], failed_jobs: [] };
    }
    const [counts, schedulers, failed] = await Promise.all([
      queue.getJobCounts(
        'waiting',
        'active',
        'delayed',
        'completed',
        'failed',
        'prioritized',
      ),
      queue.getJobSchedulers(),
      queue.getFailed(0, FAILED_JOBS_SHOWN - 1),
    ]);
    const of = (key: string) => counts[key] ?? 0;
    return {
      name,
      counts: {
        waiting: of('waiting'),
        active: of('active'),
        delayed: of('delayed'),
        completed: of('completed'),
        failed: of('failed'),
        prioritized: of('prioritized'),
      },
      schedulers: schedulers.map((scheduler) => ({
        id: scheduler.id ?? scheduler.key,
        every_ms: scheduler.every ?? null,
        next_at: toIso(scheduler.next),
      })),
      failed_jobs: failed.map((job) => ({
        id: job.id ?? '',
        name: job.name,
        failed_reason: job.failedReason,
        attempts_made: job.attemptsMade,
        created_at: new Date(job.timestamp).toISOString(),
        finished_at: toIso(job.finishedOn),
      })),
    };
  }

  private requireRunning(name: QueueName): Queue {
    const queue = this.runtime.queue(name);
    if (queue === undefined) {
      if (this.runtime.state !== QueueState.Running) {
        throw new DomainException(ErrorCode.SERVICE_UNAVAILABLE, {
          reason: this.runtime.state,
        });
      }
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return queue;
  }
}
