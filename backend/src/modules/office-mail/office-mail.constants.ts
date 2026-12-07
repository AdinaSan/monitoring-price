import { NotificationEvent } from '../../common/enums';
import { Permission } from '../access/permission.enum';

/** Сколько писем отправляется за один тик. */
export const EMAIL_DRAIN_BATCH_SIZE = 20;

/** Письма офису и право, без которого письмо не приходит (по матрице ролей). */
export const OFFICE_EMAIL_PERMISSION = {
  [NotificationEvent.RowsPendingReview]: Permission.ReviewEdit,
  [NotificationEvent.WaveCollected]: Permission.ReviewView,
  [NotificationEvent.ExportReady]: Permission.ExportCreate,
  [NotificationEvent.OperatorLoginDenied]: Permission.OperatorsManage,
} as const satisfies Partial<Record<NotificationEvent, Permission>>;

export type OfficeEmailEvent = keyof typeof OFFICE_EMAIL_PERMISSION;

export const OFFICE_EMAIL_EVENTS: readonly OfficeEmailEvent[] = [
  NotificationEvent.RowsPendingReview,
  NotificationEvent.WaveCollected,
  NotificationEvent.ExportReady,
  NotificationEvent.OperatorLoginDenied,
];

export function isOfficeEmailEvent(
  event: NotificationEvent,
): event is OfficeEmailEvent {
  return OFFICE_EMAIL_EVENTS.some((item) => item === event);
}

/** Пути админки для ссылок в письмах (как `ROUTES` админки). */
export const ADMIN_PATHS = {
  review: '/review',
  operators: '/operators',
  export: '/export',
} as const;
