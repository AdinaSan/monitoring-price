import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { hideBackButton, onBackButtonClick, showBackButton } from "@/shared/lib/telegram";
import { ROUTES } from "../routes";
import { canGoBack, isRootPath } from "./back-navigation";

/**
 * Синхронизирует BackButton Telegram с роутером: на вложенных экранах показан и ведёт на шаг назад,
 * на корневом скрыт. Если экран открыт ссылкой из бота (шагать назад некуда), ведёт к списку заданий.
 */
export function TelegramBackButton() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const isRoot = isRootPath(pathname);

  useEffect(() => {
    if (isRoot) {
      hideBackButton();
      return;
    }
    showBackButton();
    return onBackButtonClick(() => {
      // Проверяем в момент нажатия: история могла измениться, пока экран был открыт.
      if (canGoBack(key)) void navigate(-1);
      else void navigate(ROUTES.tasks, { replace: true });
    });
  }, [isRoot, key, navigate]);

  return null;
}
