import type { ErrorCode } from '../error-code.enum';

/** Тексты ошибок на английском. */
export const ERROR_MESSAGES_EN: Record<ErrorCode, string> = {
  BAD_REQUEST: 'The request is malformed.',
  IDEMPOTENCY_KEY_MISSING: 'The Idempotency-Key header is missing.',
  UNAUTHORIZED: 'Sign-in is required.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  TELEGRAM_INIT_DATA_INVALID:
    'Telegram sign-in could not be verified. Reopen the app from the bot.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested item was not found.',
  CONFLICT: 'Data conflict. Refresh the page and try again.',
  TASK_LOCKED: 'This store has already been taken by another operator.',
  ROW_VERSION_CONFLICT:
    'The row was changed by another user. Refresh the data and try again.',
  IDEMPOTENCY_REQUEST_IN_PROGRESS:
    'A request with this idempotency key is still being processed.',
  GONE: 'The resource is no longer available.',
  INVITE_EXPIRED: 'The invitation link has expired. Request a new one.',
  PAYLOAD_TOO_LARGE: 'The request payload is too large.',
  VALIDATION_FAILED: 'The data failed validation.',
  IDEMPOTENCY_KEY_REUSED:
    'The idempotency key has already been used with different data.',
  TOO_MANY_REQUESTS: 'Too many requests. Please try again later.',
  INTERNAL_ERROR: 'Internal server error. We are already looking into it.',
  SERVICE_UNAVAILABLE:
    'The service is temporarily unavailable. Please try again later.',
  AUTH_INVALID_CREDENTIALS: 'Incorrect login or password.',
  AUTH_ACCESS_DENIED:
    'You do not have access to the admin panel. Contact the super admin.',
  ORIGIN_NOT_ALLOWED:
    'The request came from an origin that is not allowed. Open the admin panel at its own address and try again.',
  USER_ALREADY_EXISTS: 'A team member with this login or email already exists.',
  LAST_SUPERADMIN:
    'The last super admin cannot be disabled or demoted. Assign another super admin first.',
  PASSWORD_POLICY_VIOLATION: 'The password does not meet the requirements.',
  AUTH_LOCKED:
    'Sign-in is temporarily locked after several failed attempts. Please try again later.',
  OPERATOR_NOT_REGISTERED:
    'You have not signed in with an invitation link yet. Open the link from the office in the bot.',
  OPERATOR_REVOKED:
    'Access has been disabled by the office. Contact your manager.',
  OPERATOR_PHONE_TAKEN: 'This phone number is already in the system.',
  INVITATION_ALREADY_ACTIVE:
    'This number already has an active invitation. Refresh the page and try again.',
  OPERATOR_STATE_CONFLICT:
    "This action is not available in the operator's current status. Refresh the page.",
  // locations
  REGION_CODE_TAKEN: 'A region with this code already exists.',
  LOCATION_NAME_TAKEN:
    'A record with this name or code already exists. Change the value.',
  LOCATION_IN_USE:
    'Cannot archive: there are active related records. Archive or move them first.',
  LOCATION_ARCHIVED:
    'The selected region, city, chain or store is archived. Choose an active one.',
  STORE_PAIR_REGION_MISMATCH:
    'An our-store / competitor-store pair is only possible within one region.',
  // catalog
  CATEGORY_HAS_SKUS:
    'The category cannot be archived: it has active SKUs. Move or archive them first.',
  CATALOG_CODE_TAKEN: 'This code is already taken. Use another one.',
  CATALOG_ITEM_ARCHIVED: 'The record is archived. Restore it first.',
  CATALOG_ITEM_PROTECTED:
    'This is a built-in item and cannot be deleted or archived. You can hide it.',
  PARAMETER_VALUE_INVALID:
    'The parameter value is not valid: check the type and the allowed range.',
  // waves
  BASKET_CODE_TAKEN: 'A basket with this code already exists.',
  BASKET_ARCHIVED: 'The basket is archived. Restore it first.',
  BASKET_NO_ACTIVE_VERSION:
    'The basket has no active version, so a collection cannot be started.',
  BASKET_NOTHING_TO_COLLECT:
    'Nothing to collect: no stores of the basket competitors are linked to the basket.',
  WAVE_CLOSED: 'The collection is already closed.',
  TASK_ASSIGNMENT_CONFLICT:
    'The assignment cannot be changed: the store is already in progress or collected.',
  QUEUE_JOB_NOT_FAILED: 'Only a failed job can be retried.',
  ASSIGNMENT_OPERATOR_NOT_ELIGIBLE:
    'This operator cannot be assigned to the store: they are disabled or work in another region.',
  // imports
  IMPORT_HAS_ERRORS:
    'The file has errors — fix them and upload the file again. A file with errors is not applied.',
  IMPORT_ALREADY_APPLIED:
    'The upload has already been applied and cannot be cancelled.',
  IMPORT_OUTDATED:
    'The data changed after the file was checked (a new basket version or catalogue). Upload the file again.',
  IMPORT_EXPIRED: 'The file check has expired. Upload the file again.',
  IMPORT_DISCARDED: 'The upload was cancelled. Upload the file again.',
  IMPORT_FILE_INVALID:
    'The file is not suitable: an .xlsx following the template is required. See the error details for the reason.',
  // exports
  EXPORT_NOTHING_TO_EXPORT:
    'There is nothing to export: this collection has no stores with suitable prices yet. Approve stores in Review or choose another collection.',
  // locks
  OPERATOR_HAS_ACTIVE_TASK:
    'You already have a store in progress. Release it first.',
  TASK_NOT_LOCKED_BY_YOU:
    'The store is no longer locked by you: the lock expired or was removed. Your data is saved — take the store again.',
  TASK_NOT_AVAILABLE: 'This store is not available to you.',
  ROW_LOCKED_BY_OFFICE:
    'The row has already been checked by the office and cannot be changed. If the price has changed, the office will return the row for rework.',
  // photos
  PHOTO_FILE_INVALID: 'The file is not a photo. Take the picture again.',
  PHOTO_LINK_INVALID: 'The photo link has expired. Refresh the screen.',
  METRIC_FORMULA_INVALID:
    'The formula has an error. Fix the highlighted place.',
  METRIC_CODE_TAKEN:
    'A metric with this code already exists. Choose another code.',
};
