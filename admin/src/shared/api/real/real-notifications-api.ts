import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { NotificationsApi } from "../notifications-api";

/** Шаблоны уведомлений и подписки на письма поверх сгенерированного клиента. */
export function createRealNotificationsApi(api: ApiClient): NotificationsApi {
  return {
    listNotificationTemplates: async (channel) =>
      requireData(
        await api.GET("/api/v1/admin/notification-templates", { params: { query: { channel } } }),
      ).items,
    updateNotificationTemplate: async (channel, event, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/notification-templates/{channel}/{event}", {
          params: { path: { channel, event } },
          body,
        }),
      ),
    resetNotificationTemplate: async (channel, event) =>
      requireData(
        await api.POST("/api/v1/admin/notification-templates/{channel}/{event}/reset", {
          params: { path: { channel, event } },
        }),
      ),
    getBotStatus: async () => requireData(await api.GET("/api/v1/admin/bot/status")),
    listEmailSubscriptions: async () =>
      requireData(await api.GET("/api/v1/admin/me/email-subscriptions")).items,
    updateEmailSubscriptions: async (items) =>
      requireData(
        await api.PUT("/api/v1/admin/me/email-subscriptions", { body: { items: [...items] } }),
      ).items,
  };
}
