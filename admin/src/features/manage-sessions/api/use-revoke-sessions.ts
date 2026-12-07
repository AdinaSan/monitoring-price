import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";
import { mySessionsQueryOptions } from "./use-sessions";

/** Завершить один свой сеанс; список обновляется и при ошибке (сеанс мог уже исчезнуть). */
export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.revokeSession(id),
    onSettled: () => queryClient.invalidateQueries(mySessionsQueryOptions),
  });
}

/** Завершить все сеансы, кроме текущего; результат — сколько завершено. */
export function useRevokeOtherSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminApi.revokeOtherSessions(),
    onSettled: () => queryClient.invalidateQueries(mySessionsQueryOptions),
  });
}
