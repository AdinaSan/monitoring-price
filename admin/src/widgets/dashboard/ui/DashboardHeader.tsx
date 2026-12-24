import { appIcons, Button, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { hasPermission, useSession } from "@/entities/session";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle } from "@/shared/ui";

/** Заголовок дашборда: что на странице одной строкой и «Экспорт в Excel» (право `export.create`). */
export function DashboardHeader() {
  const { t } = useTranslation();
  const canExport = hasPermission(useSession(), "export.create");
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-3">
        <PageTitle>{t("nav.dashboard")}</PageTitle>
        <p className="text-body text-text-secondary">{t("dashboard_screen.lead")}</p>
      </div>
      {canExport ? (
        <Button asChild variant="secondary">
          <Link to={ROUTES.export}>
            <Icon icon={appIcons.export} />
            {t("common.export_xlsx")}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
