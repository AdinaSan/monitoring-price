import { z } from "zod";

/** Пусто = тот же origin: в dev `/api` проксирует Vite, в проде — веб-сервер. */
const DEFAULT_API_BASE_URL = "";
const DEFAULT_API_TIMEOUT_MS = 15_000;

/** Переменные окружения Vite (`VITE_*`). Описание — в `admin/.env.example`. */
const envSchema = z.object({
  /** Origin API без `/api/v1`: пути уже есть в сгенерированном клиенте. Пусто — тот же origin (через прокси). */
  VITE_API_BASE_URL: z.string().default(DEFAULT_API_BASE_URL),
  /** Таймаут запроса к API, мс. */
  VITE_API_TIMEOUT_MS: z.coerce.number().int().positive().default(DEFAULT_API_TIMEOUT_MS),
  /** `true` — API админки отвечает мок в памяти (бэкенд не нужен). В проде не включать. */
  VITE_API_MOCK: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

export interface Env {
  apiBaseUrl: string;
  apiTimeoutMs: number;
  apiMock: boolean;
}

/** Проверяет сырое окружение и возвращает типизированную конфигурацию; при ошибке падает с понятным списком полей. */
export function parseEnv(raw: unknown): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return {
    apiBaseUrl: result.data.VITE_API_BASE_URL,
    apiTimeoutMs: result.data.VITE_API_TIMEOUT_MS,
    apiMock: result.data.VITE_API_MOCK,
  };
}

export const env: Env = parseEnv(import.meta.env);
