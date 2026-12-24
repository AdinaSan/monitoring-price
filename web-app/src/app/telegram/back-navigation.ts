import { ROUTES } from "../routes";

/** Корневые экраны: на них системная кнопка «Назад» Telegram скрыта. */
export const ROOT_PATHS: readonly string[] = [ROUTES.root, ROUTES.tasks];

export function isRootPath(pathname: string): boolean {
  return ROOT_PATHS.includes(pathname);
}

/** Ключ первой записи истории роутера: до неё `navigate(-1)` уходит из приложения. */
export const FIRST_LOCATION_KEY = "default";

/** Номер текущей записи в истории браузера, который ведёт роутер (`history.state.idx`); нет — `null`. */
function historyIndex(): number | null {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null || !("idx" in state)) return null;
  return typeof state.idx === "number" ? state.idx : null;
}

/**
 * Есть ли куда идти «назад» внутри приложения. Ключ записи для этого не годится: запуск по ссылке
 * из бота делает переход с заменой (корень → маркет), ключ уже не «default», а запись в истории
 * всё ещё первая — `navigate(-1)` тогда ничего не делает, и оператор застревает на экране.
 * Поэтому смотрим номер записи; ключ — запасной признак там, где номера нет (тесты без браузера).
 */
export function canGoBack(locationKey: string): boolean {
  const index = historyIndex();
  return index === null ? locationKey !== FIRST_LOCATION_KEY : index > 0;
}
