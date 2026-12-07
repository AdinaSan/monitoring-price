import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";

/** Матрица «роль → права» (`GET /admin/roles/matrix`, право `users.manage`); только чтение. */
export function useRolesMatrix() {
  return useQuery({ queryKey: ["roles-matrix"], queryFn: () => adminApi.getRolesMatrix() });
}
