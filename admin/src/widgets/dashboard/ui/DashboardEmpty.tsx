import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { hasPermission, useSession } from "@/entities/session";
import { ROUTES } from "@/shared/config/routes";

/** «Сейчас сборов нет» (States): нет ни идущих сборов, ни закрытых с незавершёнными маркетами; ссылки на назначение заданий и корзины — по правам. */
export function DashboardEmpty() {
  const { t } = useTranslation();
  const session = useSession();
  const canAssign = hasPermission(session, "operators.view");
  const canBaskets = hasPermission(session, "settings.manage");
  return (
    <EmptyState
      icon={appIcons.time}
      title={t("dashboard_screen.empty_title")}
      description={t("dashboard_screen.empty_text")}
      actions={
        canAssign || canBaskets ? (
          <div className="flex flex-wrap justify-center gap-3">
            {canAssign ? (
              <Button asChild>
                <Link to={ROUTES.operators}>{t("dashboard_screen.empty_assign")}</Link>
              </Button>
            ) : null}
            {canBaskets ? (
              <Button asChild variant="secondary">
                <Link to={ROUTES.settingsBaskets}>{t("dashboard_screen.empty_baskets")}</Link>
              </Button>
            ) : null}
          </div>
        ) : null
      }
    />
  );
}
