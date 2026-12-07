import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/*
 * Окружение e2e-тестов: не читаем .env, глушим логи, порог диска 100% —
 * чтобы результат не зависел от машины разработчика. БД и Redis подменяются в тестах.
 */
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.HEALTH_DISK_THRESHOLD_PERCENT = '1';
process.env.HEALTH_CHECK_TIMEOUT_MS = '1000';
// Адрес админки для CSRF-проверки Origin (e2e админки).
// Планировщик BullMQ в e2e не запускаем: Redis подменён, тик вызывается напрямую.
process.env.QUEUE_ENABLED = 'false';
// locks: SSE без Redis pub/sub — события только в пределах процесса.
process.env.REALTIME_PUBSUB_ENABLED = 'false';
// Лимит частоты: наборы e2e шлют сотни запросов с одного адреса; проверяется в rate-limit.e2e-spec.ts.
process.env.RATE_LIMIT_ENABLED = 'false';
process.env.CORS_ORIGINS = 'https://admin.korzinka.test';
// Telegram и внутренний API: фиктивные значения только для e2e (подпись initData считается в тестах).
process.env.TELEGRAM_BOT_TOKEN =
  '1234567890:TEST-bot-token-for-e2e-only-000000';
process.env.TELEGRAM_BOT_USERNAME = 'korzinka_test_bot';
process.env.INTERNAL_API_TOKEN = 'test-internal-token-0123456789abcdef-e2e';
// photos: секрет подписанных ссылок и временный каталог хранилища для e2e.
process.env.FILE_URL_SECRET = 'test-file-url-secret-0123456789abcdef-e2e';
process.env.STORAGE_DIR = mkdtempSync(join(tmpdir(), 'korzinka-e2e-storage-'));
