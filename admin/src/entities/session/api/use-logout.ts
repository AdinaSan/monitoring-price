import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";
import { sessionKeys } from "../model/query-keys";
import { meQueryOptions } from "./use-me";

/** Выход: сервер гасит cookie; локально сбрасываем данные и помечаем сессию как закрытую. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminApi.logout(),
    onSettled: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== sessionKeys.all[0],
      });
      queryClient.setQueryData(meQueryOptions.queryKey, null);
    },
  });
}
