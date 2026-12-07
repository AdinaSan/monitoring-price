import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { hideBackButton, onBackButtonClick, showBackButton } from "@/shared/lib/telegram";
import { ROUTES } from "../routes";
import { FIRST_LOCATION_KEY, isRootPath } from "./back-navigation";

/**
 * Синхронизирует BackButton Telegram с роутером: на вложенных экранах показан и ведёт на шаг назад,
 * на корневом скрыт. Если экран открыт глубокой ссылкой (истории нет), ведёт к списку заданий.
 */
export function TelegramBackButton() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const isRoot = isRootPath(pathname);
  const hasHistory = key !== FIRST_LOCATION_KEY;

  useEffect(() => {
    if (isRoot) {
      hideBackButton();
      return;
    }
    showBackButton();
    return onBackButtonClick(() => {
      if (hasHistory) void navigate(-1);
      else void navigate(ROUTES.tasks, { replace: true });
    });
  }, [isRoot, hasHistory, navigate]);

  return null;
}
