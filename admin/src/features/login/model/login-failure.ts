import { ERROR_CODES, isApiError } from "@pm/api-client";
import {
  accessDeniedDetailsSchema,
  invalidCredentialsDetailsSchema,
  lockedDetailsSchema,
  type AccessDeniedDetails,
} from "@/shared/api";

export type LoginFailure =
  | { kind: "invalid"; attemptsLeft: number | null }
  | { kind: "locked"; lockedUntil: Date }
  | { kind: "denied"; details: AccessDeniedDetails }
  | { kind: "other"; error: Error };

/** Разбирает ошибку `POST /auth/login` по коду (не по тексту и не только по статусу). */
export function classifyLoginError(error: Error | null): LoginFailure | null {
  if (!error) return null;
  if (!isApiError(error)) return { kind: "other", error };

  switch (error.code) {
    case ERROR_CODES.AUTH_INVALID_CREDENTIALS: {
      const details = invalidCredentialsDetailsSchema.safeParse(error.details);
      return { kind: "invalid", attemptsLeft: details.success ? details.data.attempts_left : null };
    }
    case ERROR_CODES.AUTH_LOCKED: {
      const details = lockedDetailsSchema.safeParse(error.details);
      return details.success
        ? { kind: "locked", lockedUntil: new Date(details.data.locked_until) }
        : { kind: "other", error };
    }
    case ERROR_CODES.AUTH_ACCESS_DENIED: {
      const details = accessDeniedDetailsSchema.safeParse(error.details);
      return details.success ? { kind: "denied", details: details.data } : { kind: "other", error };
    }
    default:
      return { kind: "other", error };
  }
}
