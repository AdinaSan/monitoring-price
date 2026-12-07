import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CreateOfficeUserRequest,
  type OfficeUser,
  type UpdateOfficeUserRequest,
} from "@/shared/api";
import { staffKeys } from "./use-staff";

/** Создать сотрудника (`POST /admin/users`); ошибки разбирает форма по коду (`mapStaffError`). */
export function useCreateStaff() {
  const queryClient = useQueryClient();
  return useMutation<OfficeUser, Error, CreateOfficeUserRequest>({
    mutationFn: (body) => adminApi.createUser(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

interface UpdateStaffVariables {
  id: string;
  body: UpdateOfficeUserRequest;
}

/** Изменить роль, регионы, статус (`PATCH /admin/users/{id}`). */
export function useUpdateStaff() {
  const queryClient = useQueryClient();
  return useMutation<OfficeUser, Error, UpdateStaffVariables>({
    mutationFn: ({ id, body }) => adminApi.updateUser(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

interface ResetPasswordVariables {
  id: string;
  password: string;
}

/** Сбросить пароль (`POST /admin/users/{id}/reset-password`); список обновляем — снимается блокировка входа. */
export function useResetStaffPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, password }: ResetPasswordVariables) =>
      adminApi.resetUserPassword(id, password),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}
