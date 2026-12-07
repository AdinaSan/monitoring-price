import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi, type UsersQuery } from "@/shared/api";

export const staffKeys = {
  all: ["staff"] as const,
  list: (query: UsersQuery) => ["staff", "list", query] as const,
};

/** Сотрудники офиса с фильтрами и страницей (`GET /admin/users`, право `users.manage`). */
export function useStaffList(query: UsersQuery) {
  return useQuery({
    queryKey: staffKeys.list(query),
    queryFn: () => adminApi.listUsers(query),
    // при смене фильтра таблица не мигает скелетом, пока грузится новая выборка
    placeholderData: keepPreviousData,
  });
}
