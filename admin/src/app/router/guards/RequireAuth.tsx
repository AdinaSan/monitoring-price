import { Navigate, Outlet, useLocation } from "react-router";
import { isUnauthorized, SessionContext, useMe } from "@/entities/session";
import { buildLoginPath } from "@/shared/lib/next-path";
import { ROUTES } from "@/shared/config/routes";
import { RouteFallback } from "../RouteFallback";
import { SessionErrorScreen } from "./SessionErrorScreen";

/**
 * Охранник закрытой зоны: без сессии (401) ведёт на `/login?next=<адрес>`, после выхода — на `/login`,
 * при сбое сети/сервера показывает экран с повтором. Профиль отдаёт вложенным маршрутам через `useSession()`.
 */
export function RequireAuth() {
  const { data, error, isPending, refetch } = useMe();
  const location = useLocation();

  if (error && isUnauthorized(error)) {
    return <Navigate to={buildLoginPath(location.pathname + location.search)} replace />;
  }
  if (data) {
    return (
      <SessionContext value={data}>
        <Outlet />
      </SessionContext>
    );
  }
  if (data === null) return <Navigate to={ROUTES.login} replace />;
  if (error) return <SessionErrorScreen error={error} onRetry={() => void refetch()} />;
  if (isPending) return <RouteFallback />;
  return null;
}
