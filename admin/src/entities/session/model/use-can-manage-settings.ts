import { hasPermission } from "./permissions";
import { useSession } from "./session-context";

/** Право `settings.manage`: без него справочники только для чтения, кнопок записи нет. */
export function useCanManageSettings(): boolean {
  return hasPermission(useSession(), "settings.manage");
}
