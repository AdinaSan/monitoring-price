import { backButton } from "@telegram-apps/sdk-react";

/** Показывает системную кнопку «Назад» Telegram. */
export function showBackButton(): void {
  backButton.show.ifAvailable();
}

/** Скрывает системную кнопку «Назад». */
export function hideBackButton(): void {
  backButton.hide.ifAvailable();
}

/** Подписка на нажатие «Назад». Возвращает функцию отписки; вне Telegram — пустую. */
export function onBackButtonClick(handler: () => void): () => void {
  if (!backButton.onClick.isAvailable()) return () => undefined;
  return backButton.onClick(handler);
}
