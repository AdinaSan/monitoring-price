import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationTemplate,
  type UpdateNotificationTemplateRequest,
} from "@/shared/api";

export const templateKeys = {
  all: ["notification-templates"] as const,
  list: (channel: NotificationChannel) => ["notification-templates", channel] as const,
};

/** Шаблоны одного канала в порядке показа (`GET /admin/notification-templates`). */
export function useNotificationTemplates(channel: NotificationChannel) {
  return useQuery({
    queryKey: templateKeys.list(channel),
    queryFn: () => adminApi.listNotificationTemplates(channel),
  });
}

/** Подменяет в кэше канала одну запись (ответ сервера или оптимистичное значение). */
function replaceTemplate(
  client: QueryClient,
  channel: NotificationChannel,
  next: NotificationTemplate,
): void {
  client.setQueryData<NotificationTemplate[]>(templateKeys.list(channel), (previous) =>
    previous?.map((item) => (item.event === next.event ? next : item)),
  );
}

interface UpdateVariables {
  event: NotificationEvent;
  body: UpdateNotificationTemplateRequest;
}

/** Сохранить текст, тему или кнопку: ответ подменяет строку в кэше. */
export function useUpdateTemplate(channel: NotificationChannel) {
  const client = useQueryClient();
  return useMutation<NotificationTemplate, Error, UpdateVariables>({
    mutationFn: ({ event, body }) => adminApi.updateNotificationTemplate(channel, event, body),
    onSuccess: (template) => replaceTemplate(client, channel, template),
  });
}

/** Включить или выключить уведомление: переключатель меняется сразу, при ошибке возвращается назад. */
export function useToggleTemplate(channel: NotificationChannel) {
  const client = useQueryClient();
  return useMutation<
    NotificationTemplate,
    Error,
    { event: NotificationEvent; isEnabled: boolean },
    { previous: NotificationTemplate[] | undefined }
  >({
    mutationFn: ({ event, isEnabled }) =>
      adminApi.updateNotificationTemplate(channel, event, { is_enabled: isEnabled }),
    onMutate: async ({ event, isEnabled }) => {
      await client.cancelQueries({ queryKey: templateKeys.list(channel) });
      const previous = client.getQueryData<NotificationTemplate[]>(templateKeys.list(channel));
      client.setQueryData<NotificationTemplate[]>(templateKeys.list(channel), (items) =>
        items?.map((item) => (item.event === event ? { ...item, is_enabled: isEnabled } : item)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      client.setQueryData(templateKeys.list(channel), context?.previous);
    },
    onSuccess: (template) => replaceTemplate(client, channel, template),
  });
}

/** Вернуть стандартный текст и кнопку. */
export function useResetTemplate(channel: NotificationChannel) {
  const client = useQueryClient();
  return useMutation<NotificationTemplate, Error, NotificationEvent>({
    mutationFn: (event) => adminApi.resetNotificationTemplate(channel, event),
    onSuccess: (template) => replaceTemplate(client, channel, template),
  });
}
