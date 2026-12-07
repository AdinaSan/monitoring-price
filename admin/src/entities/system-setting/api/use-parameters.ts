import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type ParameterKey,
  type ParameterValue,
  type SystemParameter,
} from "@/shared/api";

export const parameterKeys = { all: ["parameters"] as const };

/** Все параметры системы с типами, границами и подписями на трёх языках (`GET /admin/params`). */
export function useParameters() {
  return useQuery({ queryKey: parameterKeys.all, queryFn: () => adminApi.listParameters() });
}

/** Сохранить один параметр; ответ подменяет строку в кэше, не перезагружая весь список. */
export function useUpdateParameter() {
  const client = useQueryClient();
  return useMutation<SystemParameter, Error, { key: ParameterKey; value: ParameterValue }>({
    mutationFn: ({ key, value }) => adminApi.updateParameter(key, value),
    onSuccess: (updated) =>
      client.setQueryData<SystemParameter[]>(parameterKeys.all, (previous) =>
        previous?.map((item) => (item.key === updated.key ? updated : item)),
      ),
  });
}
