import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CreateOperatorRequest,
  type Operator,
  type OperatorWithInvitation,
  type UpdateOperatorRequest,
} from "@/shared/api";
import { operatorKeys } from "./use-operators";

/** После любого действия список, карточки и журналы устарели. */
function useRefreshOperators() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: operatorKeys.all });
}

/** Архив и возврат меняют ещё и маркеты волн: устаревают назначения, волна, дашборд. */
function useRefreshEverything() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries();
}

/**
 * Создать оператора и получить ссылку (`POST /admin/operators`); ссылка видна только в этом ответе.
 * С `restore_archived` — вернуть оператора из архива.
 */
export function useCreateOperator() {
  const refresh = useRefreshEverything();
  return useMutation<OperatorWithInvitation, Error, CreateOperatorRequest>({
    mutationFn: (body) => adminApi.createOperator(body),
    onSuccess: refresh,
  });
}

/**
 * Изменить ФИО, телефон, регионы (`PATCH …/{id}`). Убранный регион снимает закрепления и задания,
 * поэтому устаревают и назначения.
 */
export function useUpdateOperator() {
  const queryClient = useQueryClient();
  return useMutation<Operator, Error, { id: string; body: UpdateOperatorRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateOperator(id, body),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/** Перевыпустить ссылку (`POST …/invite`): прежняя гаснет. */
export function useReissueInvitation() {
  const refresh = useRefreshOperators();
  return useMutation<OperatorWithInvitation, Error, string>({
    mutationFn: (id) => adminApi.reissueOperatorInvitation(id),
    onSuccess: refresh,
  });
}

/** Отозвать действующую ссылку без новой (`POST …/invitation/revoke`). */
export function useRevokeInvitation() {
  const refresh = useRefreshOperators();
  return useMutation<Operator, Error, string>({
    mutationFn: (id) => adminApi.revokeOperatorInvitation(id),
    onSuccess: refresh,
  });
}

/** В архив: доступ закрыт, не доделанные маркеты свободны, данные сохранены (`POST …/revoke`). */
export function useRevokeOperatorAccess() {
  const refresh = useRefreshEverything();
  return useMutation<Operator, Error, string>({
    mutationFn: (id) => adminApi.revokeOperatorAccess(id),
    onSuccess: refresh,
  });
}

/** Вернуть из архива: новая ссылка (`POST …/restore`). */
export function useRestoreOperatorAccess() {
  const refresh = useRefreshEverything();
  return useMutation<OperatorWithInvitation, Error, string>({
    mutationFn: (id) => adminApi.restoreOperatorAccess(id),
    onSuccess: refresh,
  });
}
