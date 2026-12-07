import { Test } from '@nestjs/testing';
import { Redis } from 'ioredis';
import { AppConfigService } from '../../config/app-config.service';
import { ENV_DEFAULTS } from '../../config/env.constants';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { SchedulerTickService } from '../waves/scheduler/scheduler-tick.service';
import { QueueName, QueueState } from './queue.constants';
import { QueueRuntime } from './queue-runtime.service';

/**
 * Проверки с настоящим Redis запускаются, только если задан `REDIS_TEST_URL`
 * (например, `REDIS_TEST_URL=redis://localhost:6379 bun run test queue-runtime`);
 * без него — пропускаются: на машинах без Docker Redis нет, а логика тика проверена на PGlite.
 */
const REDIS_TEST_URL = process.env.REDIS_TEST_URL;
const itWithRedis = REDIS_TEST_URL === undefined ? it.skip : it;
const TICK_EVERY_MS = 60_000;
const REDIS_TIMEOUT_MS = 20_000;

const EMPTY_TICK = { at: '', created: [], skipped: [], closed: [], failed: [] };

function configWith(overrides: Record<string, unknown>) {
  const values: Record<string, unknown> = {
    ...ENV_DEFAULTS,
    REDIS_URL: REDIS_TEST_URL ?? 'redis://localhost:6379',
    QUEUE_PREFIX: `pm-test-${String(process.pid)}`,
    SCHEDULER_TICK_EVERY_MS: TICK_EVERY_MS,
    ...overrides,
  };
  return { get: (key: string) => values[key] };
}

async function createRuntime(
  overrides: Record<string, unknown>,
  redis: object,
) {
  const run = jest.fn(() => Promise.resolve(EMPTY_TICK));
  const moduleRef = await Test.createTestingModule({
    providers: [
      QueueRuntime,
      { provide: AppConfigService, useValue: configWith(overrides) },
      { provide: REDIS_CLIENT, useValue: redis },
      { provide: SchedulerTickService, useValue: { run } },
    ],
  }).compile();
  return { runtime: moduleRef.get(QueueRuntime), run };
}

describe('QueueRuntime', () => {
  it('does not start when QUEUE_ENABLED=false', async () => {
    const ping = jest.fn();
    const { runtime } = await createRuntime({ QUEUE_ENABLED: false }, { ping });
    await runtime.onApplicationBootstrap();
    expect(runtime.state).toBe(QueueState.Disabled);
    expect(runtime.queue(QueueName.Scheduler)).toBeUndefined();
    expect(ping).not.toHaveBeenCalled();
  });

  it('keeps the app running without Redis and waits for it', async () => {
    const ping = jest.fn(() =>
      Promise.reject(new Error('Connection is closed.')),
    );
    const { runtime } = await createRuntime({ QUEUE_ENABLED: true }, { ping });
    await runtime.onApplicationBootstrap();
    expect(runtime.state).toBe(QueueState.RedisUnavailable);
    expect(runtime.queue(QueueName.Scheduler)).toBeUndefined();
    await runtime.onApplicationShutdown();
  });

  itWithRedis(
    'registers the repeatable tick and runs it through a worker (real Redis)',
    async () => {
      const redis = new Redis(REDIS_TEST_URL ?? '');
      const { runtime, run } = await createRuntime(
        { QUEUE_ENABLED: true },
        redis,
      );
      try {
        await runtime.onApplicationBootstrap();
        expect(runtime.state).toBe(QueueState.Running);
        const queue = runtime.queue(QueueName.Scheduler);
        const schedulers = await queue?.getJobSchedulers();
        expect(schedulers?.[0]).toMatchObject({ every: TICK_EVERY_MS });
        await queue?.add('tick', {});
        await new Promise((resolve) => setTimeout(resolve, 1_000));
        expect(run).toHaveBeenCalled();
        await queue?.obliterate({ force: true });
      } finally {
        await runtime.onApplicationShutdown();
        redis.disconnect();
      }
    },
    REDIS_TIMEOUT_MS,
  );
});
