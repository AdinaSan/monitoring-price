import { appIcons, Button, EmptyState } from "@pm/ui";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRouteError } from "react-router";
import { reportClientError } from "@/shared/lib/monitoring";
import { ROUTES } from "@/shared/config/routes";

/**
 * Сбой при показе страницы (ошибка в коде экрана или не загрузился файл раздела после обновления
 * приложения): вместо технической страницы — понятное состояние и «Обновить страницу».
 */
export function RouteErrorScreen() {
  const { t } = useTranslation();
  const error = useRouteError();
  useEffect(() => reportClientError(error), [error]);
  return (
    <div className="grid min-h-dvh place-items-center bg-bg-page p-4 text-ink">
      <div className="w-full max-w-modal rounded-card bg-surface-1">
        <EmptyState
          icon={appIcons.error}
          tone="error"
          title={t("states.crash_title")}
          description={t("states.crash_text")}
          actions={
            <>
              <Button shape="pill" size="lg" onClick={() => window.location.reload()}>
                {t("states.reload")}
              </Button>
              <Button variant="link" asChild>
                <a href={ROUTES.dashboard}>{t("states.to_dashboard")}</a>
              </Button>
            </>
          }
        />
      </div>
    </div>
  );
}
