import type { ErrorBody, ErrorCode } from "./errors";

/**
 * Every code of the backend enum. `satisfies` makes the compiler fail after
 * `api:generate` if the backend adds or removes a code, so this list cannot drift.
 */
export const ERROR_CODES = {
  BAD_REQUEST: "BAD_REQUEST",
  IDEMPOTENCY_KEY_MISSING: "IDEMPOTENCY_KEY_MISSING",
  UNAUTHORIZED: "UNAUTHORIZED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  TELEGRAM_INIT_DATA_INVALID: "TELEGRAM_INIT_DATA_INVALID",
  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  FORBIDDEN: "FORBIDDEN",
  AUTH_ACCESS_DENIED: "AUTH_ACCESS_DENIED",
  ORIGIN_NOT_ALLOWED: "ORIGIN_NOT_ALLOWED",
  OPERATOR_NOT_REGISTERED: "OPERATOR_NOT_REGISTERED",
  OPERATOR_REVOKED: "OPERATOR_REVOKED",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  TASK_LOCKED: "TASK_LOCKED",
  ROW_VERSION_CONFLICT: "ROW_VERSION_CONFLICT",
  IDEMPOTENCY_REQUEST_IN_PROGRESS: "IDEMPOTENCY_REQUEST_IN_PROGRESS",
  USER_ALREADY_EXISTS: "USER_ALREADY_EXISTS",
  LAST_SUPERADMIN: "LAST_SUPERADMIN",
  OPERATOR_PHONE_TAKEN: "OPERATOR_PHONE_TAKEN",
  INVITATION_ALREADY_ACTIVE: "INVITATION_ALREADY_ACTIVE",
  OPERATOR_STATE_CONFLICT: "OPERATOR_STATE_CONFLICT",
  GONE: "GONE",
  INVITE_EXPIRED: "INVITE_EXPIRED",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  IDEMPOTENCY_KEY_REUSED: "IDEMPOTENCY_KEY_REUSED",
  PASSWORD_POLICY_VIOLATION: "PASSWORD_POLICY_VIOLATION",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
  AUTH_LOCKED: "AUTH_LOCKED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  REGION_CODE_TAKEN: "REGION_CODE_TAKEN",
  LOCATION_NAME_TAKEN: "LOCATION_NAME_TAKEN",
  LOCATION_IN_USE: "LOCATION_IN_USE",
  CATEGORY_HAS_SKUS: "CATEGORY_HAS_SKUS",
  CATALOG_CODE_TAKEN: "CATALOG_CODE_TAKEN",
  CATALOG_ITEM_ARCHIVED: "CATALOG_ITEM_ARCHIVED",
  CATALOG_ITEM_PROTECTED: "CATALOG_ITEM_PROTECTED",
  LOCATION_ARCHIVED: "LOCATION_ARCHIVED",
  STORE_PAIR_REGION_MISMATCH: "STORE_PAIR_REGION_MISMATCH",
  PARAMETER_VALUE_INVALID: "PARAMETER_VALUE_INVALID",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  OPERATOR_HAS_ACTIVE_TASK: "OPERATOR_HAS_ACTIVE_TASK",
  TASK_NOT_LOCKED_BY_YOU: "TASK_NOT_LOCKED_BY_YOU",
  TASK_NOT_AVAILABLE: "TASK_NOT_AVAILABLE",
  ROW_LOCKED_BY_OFFICE: "ROW_LOCKED_BY_OFFICE",
  IMPORT_HAS_ERRORS: "IMPORT_HAS_ERRORS",
  IMPORT_ALREADY_APPLIED: "IMPORT_ALREADY_APPLIED",
  IMPORT_OUTDATED: "IMPORT_OUTDATED",
  IMPORT_EXPIRED: "IMPORT_EXPIRED",
  IMPORT_DISCARDED: "IMPORT_DISCARDED",
  IMPORT_FILE_INVALID: "IMPORT_FILE_INVALID",
  BASKET_CODE_TAKEN: "BASKET_CODE_TAKEN",
  BASKET_ARCHIVED: "BASKET_ARCHIVED",
  BASKET_NO_ACTIVE_VERSION: "BASKET_NO_ACTIVE_VERSION",
  BASKET_NOTHING_TO_COLLECT: "BASKET_NOTHING_TO_COLLECT",
  WAVE_CLOSED: "WAVE_CLOSED",
  TASK_ASSIGNMENT_CONFLICT: "TASK_ASSIGNMENT_CONFLICT",
  QUEUE_JOB_NOT_FAILED: "QUEUE_JOB_NOT_FAILED",
  ASSIGNMENT_OPERATOR_NOT_ELIGIBLE: "ASSIGNMENT_OPERATOR_NOT_ELIGIBLE",
  PHOTO_FILE_INVALID: "PHOTO_FILE_INVALID",
  PHOTO_LINK_INVALID: "PHOTO_LINK_INVALID",
  METRIC_FORMULA_INVALID: "METRIC_FORMULA_INVALID",
  METRIC_CODE_TAKEN: "METRIC_CODE_TAKEN",
} as const satisfies { [K in ErrorCode]: K };

const KNOWN_CODES: readonly ErrorCode[] = Object.values(ERROR_CODES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isErrorCode(value: unknown): value is ErrorCode {
  return KNOWN_CODES.some((code) => code === value);
}

/** Validates an unknown JSON value against the standard error body; null when it does not match. */
export function parseErrorBody(value: unknown): ErrorBody | null {
  if (!isRecord(value)) return null;
  const { code, message_ru, message_uz, message_en, details } = value;
  if (!isErrorCode(code)) return null;
  if (
    typeof message_ru !== "string" ||
    typeof message_uz !== "string" ||
    typeof message_en !== "string"
  ) {
    return null;
  }
  if (details !== null && !isRecord(details)) return null;
  return { code, message_ru, message_uz, message_en, details };
}

/** Reads the response body (leaving the original intact) and parses it as an error body. */
export async function readErrorBody(response: Response): Promise<ErrorBody | null> {
  try {
    const json: unknown = await response.clone().json();
    return parseErrorBody(json);
  } catch {
    return null;
  }
}
