import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type LoginRequest, type Me } from "@/shared/api";
import { meQueryOptions } from "./use-me";

/** Вход: при успехе профиль попадает в кэш сессии. Ошибки разбирает форма по коду. */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation<Me, Error, LoginRequest>({
    mutationFn: (request) => adminApi.login(request),
    onSuccess: (me) => {
      queryClient.setQueryData(meQueryOptions.queryKey, me);
    },
  });
}
