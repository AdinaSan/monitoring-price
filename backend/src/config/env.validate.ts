import type { z } from 'zod';
import { type Env, envSchema } from './env.schema';

const ROOT_PATH_LABEL = '(root)';
const ERROR_HEADER = 'Invalid environment configuration:';
const ERROR_FOOTER = 'Check backend/.env (template: backend/.env.example).';

/** Ошибка конфигурации окружения: приложение не должно стартовать. */
export class EnvValidationError extends Error {
  constructor(readonly issues: readonly z.core.$ZodIssue[]) {
    super(formatEnvIssues(issues));
    this.name = EnvValidationError.name;
  }
}

/**
 * Валидирует переменные окружения. Пустые строки считаются отсутствующими
 * (`SMTP_USER=` в .env эквивалентно отсутствию переменной).
 * Значения в текст ошибки не попадают — только имена переменных и причины.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const present = Object.fromEntries(
    Object.entries(raw).filter(([, value]) => value !== ''),
  );
  const result = envSchema.safeParse(present);
  if (!result.success) {
    throw new EnvValidationError(result.error.issues);
  }
  return result.data;
}

function formatEnvIssues(issues: readonly z.core.$ZodIssue[]): string {
  const lines = issues.map((issue) => {
    const path = issue.path.map(String).join('.') || ROOT_PATH_LABEL;
    return `  - ${path}: ${issue.message}`;
  });
  return [ERROR_HEADER, ...lines, ERROR_FOOTER].join('\n');
}
