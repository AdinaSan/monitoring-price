import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { setUnauthorizedHandler } from "@/shared/api";
import { sessionKeys } from "../model/query-keys";

/**
 * Глобальная реакция на 401 любого запроса: сбрасываем сессию. Активный `RequireAuth` перезапросит `/me`,
 * получит 401 и уведёт на вход с возвратом на текущий адрес.
 */
export function useUnauthorizedHandler(): void {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      setUnauthorizedHandler(() => {
        void queryClient.invalidateQueries({ queryKey: sessionKeys.me });
      }),
    [queryClient],
  );
}
