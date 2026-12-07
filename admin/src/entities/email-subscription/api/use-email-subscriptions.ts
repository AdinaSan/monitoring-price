import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type EmailEvent, type EmailSubscription } from "@/shared/api";

export const emailSubscriptionKeys = { all: ["email-subscriptions"] as const };

/** Письма, доступные роли, и подписка сотрудника на каждое (`GET /admin/me/email-subscriptions`). */
export function useEmailSubscriptions() {
  return useQuery({
    queryKey: emailSubscriptionKeys.all,
    queryFn: () => adminApi.listEmailSubscriptions(),
  });
}

/**
 * Включить или выключить одно письмо (`PUT /admin/me/email-subscriptions`): переключатель меняется сразу,
 * при ошибке возвращается к прежнему значению, при успехе берётся ответ сервера.
 */
export function useToggleEmailSubscription() {
  const client = useQueryClient();
  return useMutation<
    EmailSubscription[],
    Error,
    { event: EmailEvent; isEnabled: boolean },
    { previous: EmailSubscription[] | undefined }
  >({
    mutationFn: ({ event, isEnabled }) =>
      adminApi.updateEmailSubscriptions([{ event, is_enabled: isEnabled }]),
    onMutate: async ({ event, isEnabled }) => {
      await client.cancelQueries({ queryKey: emailSubscriptionKeys.all });
      const previous = client.getQueryData<EmailSubscription[]>(emailSubscriptionKeys.all);
      client.setQueryData<EmailSubscription[]>(emailSubscriptionKeys.all, (items) =>
        items?.map((item) => (item.event === event ? { ...item, is_enabled: isEnabled } : item)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      client.setQueryData(emailSubscriptionKeys.all, context?.previous);
    },
    onSuccess: (items) => client.setQueryData(emailSubscriptionKeys.all, items),
  });
}
