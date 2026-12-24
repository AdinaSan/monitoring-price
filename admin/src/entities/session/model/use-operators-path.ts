import { operatorsTabPath, ROUTES } from "@/shared/config/routes";
import { canOpenRoute } from "./permissions";
import { useSession } from "./session-context";

/** Где у сотрудника список операторов: вкладка в «Настройки → Роли», а без доступа к ней — свой раздел. */
export function useOperatorsPath(): string {
  return canOpenRoute(useSession(), ROUTES.settingsRoles) ? operatorsTabPath : ROUTES.operators;
}
