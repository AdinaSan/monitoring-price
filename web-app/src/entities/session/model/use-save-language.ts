import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@pm/ui";
import type { AppLanguage } from "@/shared/api/app";
import { useSessionManager } from "./session-manager-context";

/**
 * Сохранение выбранного языка в профиле (`PUT /app/me/language`): fire-and-forget,
 * при ошибке — тост; локальный выбор (CloudStorage → localStorage) остаётся в силе.
 */
export function useSaveLanguage(): (language: AppLanguage) => void {
  const manager = useSessionManager();
  const { t } = useTranslation();
  return useCallback(
    (language) => {
      manager.saveLanguage(language).catch(() => {
        toast.error(t("app.auth.language_save_failed"));
      });
    },
    [manager, t],
  );
}
