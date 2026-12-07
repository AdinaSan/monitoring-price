import { type ApiError, ERROR_CODES, hasErrorCode, isApiError } from "@pm/api-client";
import { revokedDetailsSchema, type RevokedContact } from "@/shared/api/app";
import type { SessionGate } from "./types";

const HTTP_UNAUTHORIZED = 401;

/** Контакт из `details` ошибки `OPERATOR_REVOKED`; `null`, если backend не прислал его по контракту. */
export function revokedContact(error: ApiError): RevokedContact | null {
  const parsed = revokedDetailsSchema.safeParse(error.details);
  return parsed.success ? parsed.data.contact : null;
}

export function isRevokedError(error: unknown): error is ApiError {
  return hasErrorCode(error, ERROR_CODES.OPERATOR_REVOKED);
}

/** Какой экран показать после неудачного входа. Всё, что не доступ и не подпись, — сетевая ошибка. */
export function gateFromLoginError(error: unknown): SessionGate {
  if (hasErrorCode(error, ERROR_CODES.OPERATOR_NOT_REGISTERED)) return { kind: "not-registered" };
  if (isRevokedError(error)) return { kind: "revoked", contact: revokedContact(error) };
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return { kind: "reopen" };
  return { kind: "network" };
}
