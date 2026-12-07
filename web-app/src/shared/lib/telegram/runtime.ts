import { init, initData, isTMA, miniApp } from "@telegram-apps/sdk-react";

/** Query-параметр запасной ссылки бота без прямой ссылки t.me (`?startapp=task_<id>`). */
const START_APP_QUERY = "startapp";

/** Открыто ли приложение внутри Telegram (dev-мок вне Telegram подключается отдельно, в `app/telegram`). */
export function detectTelegram(): Promise<boolean> {
  return isTMA("complete");
}

/** Инициализация SDK и восстановление initData. Вызывать один раз, только внутри Telegram. */
export function initTelegramSdk(): void {
  init();
  initData.restore();
}

/** `language_code` пользователя Telegram (например, «ru», «uz», «en-US»); вне Telegram — `undefined`. */
export function getTelegramLanguageCode(): string | undefined {
  return initData.user()?.language_code;
}

/** Сообщает Telegram, что приложение готово: убирает нативную заставку. */
export function signalTelegramReady(): void {
  miniApp.ready.ifAvailable();
}

/** Сырая строка `initData` (query-string с подписью) для входа на backend; `undefined` — нет в запуске. */
export function getInitDataRaw(): string | undefined {
  return initData.raw();
}

/** Закрывает Mini App (кнопка «Закрыть» на экранах входа). */
export function closeMiniApp(): void {
  miniApp.close.ifAvailable();
}

/** Параметр запуска из ссылки бота (`startapp=…`): Telegram — из initData, вне Telegram — из адреса. */
export function getStartParam(): string | undefined {
  return (
    initData.startParam() ??
    new URLSearchParams(window.location.search).get(START_APP_QUERY) ??
    undefined
  );
}
