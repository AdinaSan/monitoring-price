import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Шаблоны уведомлений (Telegram оператору, письма офису) ──
export type NotificationTemplate = Schemas["NotificationTemplate"];
export type NotificationChannel = NotificationTemplate["channel"];
export type NotificationEvent = NotificationTemplate["event"];
export type LocalizedText = Schemas["LocalizedText"];
export type UpdateNotificationTemplateRequest = Schemas["UpdateNotificationTemplate"];
export type NotificationTemplatesQuery = NonNullable<
  operations["notificationTemplatesList"]["parameters"]["query"]
>;

// ── Статус бота (heartbeat) ──
export type BotStatus = Schemas["BotStatus"];

// ── Подписки сотрудника на письма ──
export type EmailSubscription = Schemas["EmailSubscription"];
export type EmailEvent = EmailSubscription["event"];
