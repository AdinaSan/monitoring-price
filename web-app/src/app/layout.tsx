import { Outlet } from "react-router";
import { PhotoSync } from "./offline/photo-sync";
import { RowSync } from "./offline/row-sync";
import { usePrefetchHotPages } from "./prefetch-pages";
import { LiveEvents } from "./realtime/live-events";
import { TelegramBackButton } from "./telegram/telegram-back-button";
import { UnsavedChangesSync } from "./telegram/unsaved-changes-sync";

/**
 * Общая обёртка экранов: синхронизация BackButton и подтверждения закрытия с Telegram.
 * Верхний отступ `pt-safe` (из `@pm/design-system`) держит содержимое под шапкой Telegram и вырезом экрана.
 */
export function Layout() {
  usePrefetchHotPages();
  return (
    <div className="bg-surface-1 pt-safe">
      <TelegramBackButton />
      <UnsavedChangesSync />
      <LiveEvents />
      <RowSync />
      <PhotoSync />
      <Outlet />
    </div>
  );
}
