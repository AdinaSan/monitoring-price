import { hasPermission, useSession } from "@/entities/session";

/** Право `operators.manage`: без него менеджер видит список и журнал, но не создаёт и не меняет доступ. */
export function useCanManageOperators(): boolean {
  return hasPermission(useSession(), "operators.manage");
}
