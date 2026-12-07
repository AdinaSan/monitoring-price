import {
  DEV_ENV_DEFAULTS,
  ENV_DEFAULTS,
  LogLevel,
  NodeEnv,
  PRODUCTION_REQUIRED_ENV,
} from './env.constants';
import { EnvValidationError, validateEnv } from './env.validate';

const PRODUCTION_ENV = {
  NODE_ENV: NodeEnv.Production,
  DATABASE_URL: 'postgresql://pm:secret@db.internal:5432/price_monitoring',
  REDIS_URL: 'rediss://cache.internal:6380',
  CORS_ORIGINS: 'https://admin.example.uz, https://app.example.uz',
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'monitoring@example.uz',
  SMTP_PASSWORD: 'gmail-app-password',
  SMTP_FROM: 'Korzinka Monitoring <monitoring@example.uz>',
  TELEGRAM_BOT_TOKEN: '123456789:AAEhBOweik6ad9r_QXMENQjcrGbqCr4K-ab',
  TELEGRAM_BOT_USERNAME: 'korzinka_prices_bot',
  INTERNAL_API_TOKEN: 'x'.repeat(48),
  FILE_URL_SECRET: 'f'.repeat(48),
  ADMIN_APP_URL: 'https://admin.korzinka.test',
  API_PUBLIC_URL: 'https://api.korzinka.test',
};

function captureError(raw: Record<string, unknown>): EnvValidationError {
  try {
    validateEnv(raw);
  } catch (error: unknown) {
    if (error instanceof EnvValidationError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected EnvValidationError');
}

describe('validateEnv', () => {
  it('applies local-infrastructure defaults in development', () => {
    const env = validateEnv({});

    expect(env).toMatchObject({
      NODE_ENV: NodeEnv.Development,
      PORT: ENV_DEFAULTS.PORT,
      APP_TZ: 'Asia/Tashkent',
      LOG_LEVEL: LogLevel.Info,
      API_DOCS_ENABLED: true,
      DATABASE_URL: DEV_ENV_DEFAULTS.DATABASE_URL,
      REDIS_URL: DEV_ENV_DEFAULTS.REDIS_URL,
      SMTP_HOST: DEV_ENV_DEFAULTS.SMTP_HOST,
      SMTP_PORT: DEV_ENV_DEFAULTS.SMTP_PORT,
      SMTP_SECURE: false,
      CORS_ORIGINS: [],
    });
    expect(env.TELEGRAM_BOT_TOKEN).toBeUndefined();
  });

  it('parses a complete production configuration (Gmail SMTP)', () => {
    const env = validateEnv(PRODUCTION_ENV);

    expect(env.PORT).toBe(ENV_DEFAULTS.PORT);
    expect(env.SMTP_PORT).toBe(465);
    expect(env.SMTP_SECURE).toBe(true);
    expect(env.CORS_ORIGINS).toEqual([
      'https://admin.example.uz',
      'https://app.example.uz',
    ]);
  });

  it('coerces numbers and booleans from strings', () => {
    const env = validateEnv({
      PORT: '8080',
      API_DOCS_ENABLED: 'false',
      HEALTH_DISK_THRESHOLD_PERCENT: '0.75',
    });

    expect(env.PORT).toBe(8080);
    expect(env.API_DOCS_ENABLED).toBe(false);
    expect(env.HEALTH_DISK_THRESHOLD_PERCENT).toBe(0.75);
  });

  it('treats empty strings as missing variables', () => {
    const env = validateEnv({ SMTP_USER: '', DATABASE_URL: '' });

    expect(env.SMTP_USER).toBeUndefined();
    expect(env.DATABASE_URL).toBe(DEV_ENV_DEFAULTS.DATABASE_URL);
  });

  it('requires every production variable explicitly', () => {
    const error = captureError({ NODE_ENV: NodeEnv.Production });

    const paths = error.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual([...PRODUCTION_REQUIRED_ENV]);
    expect(error.message).toContain(
      'DATABASE_URL: Required when NODE_ENV=production',
    );
  });

  it.each([
    ['PORT', { PORT: '70000' }],
    ['PORT', { PORT: 'abc' }],
    ['NODE_ENV', { NODE_ENV: 'staging' }],
    ['LOG_LEVEL', { LOG_LEVEL: 'verbose' }],
    ['APP_TZ', { APP_TZ: 'Mars/Olympus' }],
    ['DATABASE_URL', { DATABASE_URL: 'mysql://localhost/db' }],
    ['REDIS_URL', { REDIS_URL: 'http://localhost:6379' }],
    ['CORS_ORIGINS', { CORS_ORIGINS: 'admin.example.uz' }],
    ['TELEGRAM_BOT_TOKEN', { TELEGRAM_BOT_TOKEN: 'not-a-token' }],
    ['TELEGRAM_BOT_USERNAME', { TELEGRAM_BOT_USERNAME: '@korzinka' }],
    ['INTERNAL_API_TOKEN', { INTERNAL_API_TOKEN: 'short' }],
    ['HEALTH_DISK_THRESHOLD_PERCENT', { HEALTH_DISK_THRESHOLD_PERCENT: '2' }],
  ])('rejects invalid %s', (key, raw) => {
    const error = captureError(raw);

    expect(error.issues.map((issue) => issue.path[0])).toContain(key);
    expect(error.message).toContain(`- ${key}`);
  });

  it('reports missing production variables together with format errors', () => {
    const error = captureError({ NODE_ENV: NodeEnv.Production, PORT: 'abc' });

    const paths = error.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(['PORT', ...PRODUCTION_REQUIRED_ENV]);
  });

  it('lists all problems at once and never prints secret values', () => {
    const error = captureError({
      ...PRODUCTION_ENV,
      PORT: '-1',
      SMTP_PASSWORD: undefined,
      INTERNAL_API_TOKEN: 'leaked-secret',
    });

    expect(error.message).toMatch(/^Invalid environment configuration:/);
    expect(error.message).toContain('- PORT:');
    expect(error.message).toContain('- SMTP_PASSWORD:');
    expect(error.message).toContain('- INTERNAL_API_TOKEN:');
    expect(error.message).not.toContain('leaked-secret');
    expect(error.message).not.toContain('gmail-app-password');
  });

  it('requires both seed superadmin variables and hides the password', () => {
    const shortPassword = 'short-pw';
    const onlyEmail = captureError({
      SEED_SUPERADMIN_EMAIL: 'admin@korzinka.uz',
    });
    const weak = captureError({
      SEED_SUPERADMIN_EMAIL: 'admin@korzinka.uz',
      SEED_SUPERADMIN_PASSWORD: shortPassword,
    });

    expect(onlyEmail.issues.map((issue) => issue.path[0])).toEqual([
      'SEED_SUPERADMIN_PASSWORD',
    ]);
    expect(weak.message).toContain('- SEED_SUPERADMIN_PASSWORD:');
    expect(weak.message).not.toContain(shortPassword);
    expect(
      validateEnv({
        SEED_SUPERADMIN_EMAIL: 'admin@korzinka.uz',
        SEED_SUPERADMIN_PASSWORD: 'long-enough-password',
      }).SEED_SUPERADMIN_EMAIL,
    ).toBe('admin@korzinka.uz');
  });
});
