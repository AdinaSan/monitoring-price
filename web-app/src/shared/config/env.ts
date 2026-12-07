import { z } from "zod";
import { APP_LOCALES } from "@pm/ui";
import { MOCK_SCENARIOS } from "@/shared/api/app/mock/scenarios";
import { COLLECTION_MOCK_SCENARIOS } from "@/shared/api/collection/mock/scenarios";

const DEFAULT_API_TIMEOUT_MS = 15_000;
const DEFAULT_QUERY_STALE_MS = 30_000;
const DEFAULT_MOCK_LATENCY_MS = 300;

/** Переменные окружения Vite (`VITE_*`), проверяются один раз при старте. */
const envSchema = z.object({
  /** Origin API без `/api/v1`: пути уже есть в сгенерированном клиенте. Пусто — тот же origin (в dev `/api` проксирует Vite). */
  VITE_API_BASE_URL: z.string().default(""),
  VITE_API_TIMEOUT_MS: z.coerce.number().int().positive().default(DEFAULT_API_TIMEOUT_MS),
  VITE_QUERY_STALE_MS: z.coerce.number().int().nonnegative().default(DEFAULT_QUERY_STALE_MS),
  VITE_MOCK_TELEGRAM_LANGUAGE: z.enum(APP_LOCALES).default("ru"),
  /** Только dev: мок API Mini App вместо backend (в prod-сборке игнорируется и вырезается). */
  VITE_API_MOCK: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  VITE_API_MOCK_SCENARIO: z.enum(MOCK_SCENARIOS).default("active"),
  /** Мок сбора: набор данных и ошибок (`normal`, `empty`, `version-conflict`, `lock-lost`). */
  VITE_API_MOCK_COLLECTION_SCENARIO: z.enum(COLLECTION_MOCK_SCENARIOS).default("normal"),
  /** Мок: через сколько защищённых запросов сессия «истекает» (0 — никогда). */
  VITE_API_MOCK_EXPIRE_AFTER: z.coerce.number().int().nonnegative().default(0),
  VITE_API_MOCK_LATENCY_MS: z.coerce.number().int().nonnegative().default(DEFAULT_MOCK_LATENCY_MS),
});

export type Env = z.infer<typeof envSchema>;

function readEnv(): Env {
  const parsed = envSchema.safeParse(import.meta.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export const env: Env = readEnv();
