import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { firstAllowedRoute, useSession } from "@/entities/session";

/** «Нет прав доступа» (States): раздел закрыт ролью. Кнопка ведёт в первый доступный раздел. */
export function NoAccessScreen() {
  const { t } = useTranslation();
  const me = useSession();
  const home = firstAllowedRoute(me);
  return (
    <div className="rounded-card bg-surface-1">
      <EmptyState
        icon={appIcons.lock}
        title={t("no_access.title")}
        description={t("no_access.description")}
        actions={
          home ? (
            <Button asChild shape="pill" size="lg">
              <Link to={home}>{t("no_access.go_home")}</Link>
            </Button>
          ) : null
        }
      />
    </div>
  );
}
