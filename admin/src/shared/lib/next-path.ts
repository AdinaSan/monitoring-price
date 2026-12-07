import { ROUTES } from "@/shared/config/routes";

/** Имя параметра адреса возврата на экране входа: `/login?next=/review`. */
export const NEXT_PARAM = "next";

/** Допускает только внутренние пути (`/review?x=1`): без схемы, `//host` и самого экрана входа. */
export function parseNextPath(value: string | null | undefined): string | null {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  const path = value.split(/[?#]/, 1)[0];
  return path === ROUTES.login ? null : value;
}

/** Адрес входа с возвратом; без `next` для корня — просто `/login`. */
export function buildLoginPath(next?: string): string {
  const safe = parseNextPath(next);
  if (!safe || safe === ROUTES.dashboard) return ROUTES.login;
  return `${ROUTES.login}?${new URLSearchParams({ [NEXT_PARAM]: safe }).toString()}`;
}
