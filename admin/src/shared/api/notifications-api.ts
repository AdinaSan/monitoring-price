import type {
  BotStatus,
  EmailSubscription,
  NotificationChannel,
  NotificationEvent,
  NotificationTemplate,
  UpdateNotificationTemplateRequest,
} from "./types";

/**
 * Тексты уведомлений (`Admin · Notification templates`) и свои подписки на письма (`Admin · Me`).
 * Шаблоны меняет только `settings.manage`; подписки — любой вошедший сотрудник, только на доступные его роли письма.
 */
export interface NotificationsApi {
  /** `GET /admin/notification-templates?channel=`: шаблоны канала в порядке показа. */
  listNotificationTemplates: (channel: NotificationChannel) => Promise<NotificationTemplate[]>;
  /**
   * `PATCH /admin/notification-templates/{channel}/{event}`: включить/выключить, изменить текст, тему письма, кнопку.
   * 422 `VALIDATION_FAILED`: `details.fields[]` с `path` (`body.uz`) и `code` (`unknown_variable`, `malformed_placeholder`, `no_button`, `no_subject`, `not_disableable`).
   */
  updateNotificationTemplate: (
    channel: NotificationChannel,
    event: NotificationEvent,
    body: UpdateNotificationTemplateRequest,
  ) => Promise<NotificationTemplate>;
  /** `POST /admin/notification-templates/{channel}/{event}/reset`: вернуть стандартный текст и кнопку. */
  resetNotificationTemplate: (
    channel: NotificationChannel,
    event: NotificationEvent,
  ) => Promise<NotificationTemplate>;
  /** `GET /admin/bot/status` (`settings.manage`): онлайн ли бот по последнему heartbeat и когда он был на связи. */
  getBotStatus: () => Promise<BotStatus>;
  /** `GET /admin/me/email-subscriptions`: письма, доступные по роли, и включены ли они. */
  listEmailSubscriptions: () => Promise<EmailSubscription[]>;
  /** `PUT /admin/me/email-subscriptions`: изменить часть подписок; остальные не меняются. */
  updateEmailSubscriptions: (items: readonly EmailSubscription[]) => Promise<EmailSubscription[]>;
}
