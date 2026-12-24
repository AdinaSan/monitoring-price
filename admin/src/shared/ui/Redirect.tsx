import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Переход с адреса-раздела на его первую страницу (`/help` → `/help/start`), параметры адреса сохраняются.
 *
 * Вместо `<Navigate>`: тот переходит один раз, а `RegionProvider` в этот же момент дописывает `?region=`
 * и отменяет ещё не завершённый переход — экран оставался пустым. Здесь переход повторяется при каждой
 * смене адреса, пока страница-раздел на экране.
 */
export function Redirect({ to }: { to: string }) {
  const navigate = useNavigate();
  const { key, search } = useLocation();
  useEffect(() => {
    void navigate({ pathname: to, search }, { replace: true });
  }, [navigate, to, key, search]);
  return null;
}
