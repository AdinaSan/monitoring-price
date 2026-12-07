import { reportError } from '../../common/monitoring/error-reporting';
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { type DefaultJobOptions, Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { AppConfigService } from '../../config/app-config.service';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import type { SchedulerTickResult } from '../waves/scheduler/scheduler-tick.dto';
import { SchedulerTickService } from '../waves/scheduler/scheduler-tick.service';
import {
  BACKOFF_TYPE,
  QueueName,
  QueueState,
  SCHEDULER_CONCURRENCY,
  SCHEDULER_TICK_ID,
  SchedulerJobName,
} from './queue.constants';

type TickJobData = Record<string, never>;

/**
 * Инфраструктура BullMQ (BE-2.12) — тонкий запускатель: повторяющаяся задача `tick` раз в
 * `SCHEDULER_TICK_EVERY_MS` вызывает SchedulerTickService; ретраи с экспоненциальной задержкой.
 *
 * Без Redis приложение стартует как раньше: состояние `redis_unavailable`, предупреждение в
 * логе, проверка Redis повторяется каждые `QUEUE_REDIS_RETRY_MS` — как только он поднимется,
 * очереди запустятся сами. Тик можно запустить вручную (`POST /admin/queues/scheduler/run`).
 * `QUEUE_ENABLED=false` (e2e, openapi:export) — не запускается вовсе.
 * Остановка мягкая: воркер дожидается текущей задачи, соединения закрываются.
 */
@Injectable()
export class QueueRuntime
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(QueueRuntime.name);
  private currentState = QueueState.Disabled;
  private readonly queues = new Map<QueueName, Queue>();
  private readonly workers: Worker[] = [];
  private retryTimer: NodeJS.Timeout | null = null;
  private starting = false;

  constructor(
    private readonly config: AppConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly tick: SchedulerTickService,
  ) {}

  get state(): QueueState {
    return this.currentState;
  }

  queue(name: QueueName): Queue | undefined {
    return this.queues.get(name);
  }

  get queueNames(): QueueName[] {
    return Object.values(QueueName);
  }

  async onApplicationBootstrap(): Promise<void> {
    if (!this.config.get('QUEUE_ENABLED')) {
      this.logger.warn(
        'Background jobs disabled (QUEUE_ENABLED=false): the wave scheduler is not running',
      );
      return;
    }
    await this.tryStart();
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopRetrying();
    await Promise.all(this.workers.map((worker) => worker.close()));
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    this.workers.length = 0;
    this.queues.clear();
  }

  private async tryStart(): Promise<void> {
    if (this.starting) {
      return;
    }
    this.starting = true;
    try {
      if (await this.redisAvailable()) {
        await this.start();
        this.stopRetrying();
        return;
      }
      if (this.currentState !== QueueState.RedisUnavailable) {
        this.currentState = QueueState.RedisUnavailable;
        this.logger.warn(
          'Redis is unavailable: the wave scheduler is disabled until Redis is back',
        );
      }
      this.retryTimer ??= setInterval(
        () => void this.tryStart(),
        this.config.get('QUEUE_REDIS_RETRY_MS'),
      );
      this.retryTimer.unref();
    } finally {
      this.starting = false;
    }
  }

  private async start(): Promise<void> {
    const connection = {
      url: this.config.get('REDIS_URL'),
      maxRetriesPerRequest: null,
    };
    const prefix = this.config.get('QUEUE_PREFIX');
    const jobOptions: DefaultJobOptions = {
      attempts: this.config.get('QUEUE_JOB_ATTEMPTS'),
      backoff: {
        type: BACKOFF_TYPE,
        delay: this.config.get('QUEUE_JOB_BACKOFF_MS'),
      },
      removeOnComplete: { count: this.config.get('QUEUE_KEEP_COMPLETED') },
      removeOnFail: { count: this.config.get('QUEUE_KEEP_FAILED') },
    };
    const queue = new Queue<TickJobData, SchedulerTickResult>(
      QueueName.Scheduler,
      {
        connection,
        prefix,
        defaultJobOptions: jobOptions,
      },
    );
    const worker = new Worker<TickJobData, SchedulerTickResult>(
      QueueName.Scheduler,
      () => this.runTick(),
      {
        connection,
        prefix,
        concurrency: SCHEDULER_CONCURRENCY,
      },
    );
    queue.on('error', (error) => {
      this.logger.warn(error, 'Queue connection error');
    });
    worker.on('error', (error) => {
      this.logger.warn(error, 'Worker connection error');
    });
    worker.on('failed', (job, error) => {
      this.logger.error(
        error,
        `Job ${job?.name ?? 'unknown'} ${job?.id ?? ''} failed`,
      );
      reportError(error, { job: job?.name ?? 'unknown' });
    });
    await queue.upsertJobScheduler(
      SCHEDULER_TICK_ID,
      { every: this.config.get('SCHEDULER_TICK_EVERY_MS') },
      { name: SchedulerJobName.Tick, data: {}, opts: jobOptions },
    );
    this.queues.set(QueueName.Scheduler, queue);
    this.workers.push(worker);
    this.currentState = QueueState.Running;
    this.logger.log(
      `Wave scheduler started: tick every ${this.config.get('SCHEDULER_TICK_EVERY_MS')} ms`,
    );
  }

  /** Тик в задаче BullMQ: сбой части тика — ошибка задачи, BullMQ повторит её с задержкой. */
  private async runTick(): Promise<SchedulerTickResult> {
    const result = await this.tick.run();
    if (result.failed.length > 0) {
      throw new Error(
        `Scheduler tick failed: ${result.failed.map((failure) => failure.target).join(', ')}`,
      );
    }
    return result;
  }

  private async redisAvailable(): Promise<boolean> {
    const timeoutMs = this.config.get('HEALTH_CHECK_TIMEOUT_MS');
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => {
        resolve(false);
      }, timeoutMs);
    });
    try {
      return await Promise.race([this.redis.ping().then(() => true), timeout]);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private stopRetrying(): void {
    if (this.retryTimer !== null) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }
}
