const REDIS_DOWN_ERROR = 'Connection is closed.';

/** Записи XADD подменённого Redis (outbox бота): `[stream, '*', ...поля]`. */
export const FAKE_STREAM_ENTRIES: string[][] = [];

/** Подмена ioredis: методы, которые вызывают RedisModule и health. */
export function fakeRedis(up: boolean) {
  return {
    status: 'ready',
    on: () => undefined,
    connect: () => Promise.resolve(),
    quit: () => Promise.resolve('OK'),
    disconnect: () => undefined,
    xadd: (...args: string[]) => {
      FAKE_STREAM_ENTRIES.push(args);
      return Promise.resolve(`${String(FAKE_STREAM_ENTRIES.length)}-0`);
    },
    publish: () => Promise.resolve(0),
    ping: () =>
      up
        ? Promise.resolve('PONG')
        : Promise.reject(new Error(REDIS_DOWN_ERROR)),
  };
}
