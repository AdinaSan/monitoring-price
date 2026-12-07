import { ROUTES } from "../routes";

/** Корневые экраны: на них системная кнопка «Назад» Telegram скрыта. */
export const ROOT_PATHS: readonly string[] = [ROUTES.root, ROUTES.tasks];

export function isRootPath(pathname: string): boolean {
  return ROOT_PATHS.includes(pathname);
}

/** Ключ первой записи истории роутера: до неё `navigate(-1)` уходит из приложения. */
export const FIRST_LOCATION_KEY = "default";
