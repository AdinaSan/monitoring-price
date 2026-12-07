import { closingBehavior, miniApp, swipeBehavior } from "@telegram-apps/sdk-react";

/** Цвет для хрома Telegram: RGB-hex из токенов дизайн-системы. */
export type TelegramColor = Parameters<typeof miniApp.setHeaderColor>[0];

export interface ChromeColors {
  header: TelegramColor;
  background: TelegramColor;
  bottomBar: TelegramColor;
}

/**
 * Задаёт цвета шапки, фона и нижней панели Telegram. Приложение всегда светлое (Q-13),
 * поэтому параметры темы Telegram не используются: цвета передаёт вызывающий код из токенов.
 */
export function applyChromeColors(colors: ChromeColors): void {
  miniApp.setHeaderColor.ifAvailable(colors.header);
  miniApp.setBackgroundColor.ifAvailable(colors.background);
  miniApp.setBottomBarColor.ifAvailable(colors.bottomBar);
}

/** Диалог подтверждения при закрытии Mini App (пока в форме есть несохранённые данные). */
export function setClosingConfirmation(enabled: boolean): void {
  if (enabled) closingBehavior.enableConfirmation.ifAvailable();
  else closingBehavior.disableConfirmation.ifAvailable();
}

/** Вертикальный свайп Telegram сворачивает Mini App; включать его можно только вне шторок и форм. */
export function setVerticalSwipes(enabled: boolean): void {
  if (enabled) swipeBehavior.enableVertical.ifAvailable();
  else swipeBehavior.disableVertical.ifAvailable();
}
