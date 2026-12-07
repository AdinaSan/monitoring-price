import type { ResolveApi } from "./delegate";
import type { NotificationsApi } from "./notifications-api";

/** Делегат шаблонов уведомлений и подписок на письма. */
export function delegateNotifications(resolve: ResolveApi): NotificationsApi {
  return {
    listNotificationTemplates: async (channel) =>
      (await resolve()).listNotificationTemplates(channel),
    updateNotificationTemplate: async (channel, event, body) =>
      (await resolve()).updateNotificationTemplate(channel, event, body),
    resetNotificationTemplate: async (channel, event) =>
      (await resolve()).resetNotificationTemplate(channel, event),
    getBotStatus: async () => (await resolve()).getBotStatus(),
    listEmailSubscriptions: async () => (await resolve()).listEmailSubscriptions(),
    updateEmailSubscriptions: async (items) => (await resolve()).updateEmailSubscriptions(items),
  };
}
