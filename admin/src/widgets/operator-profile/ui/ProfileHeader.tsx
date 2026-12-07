import { appIcons, Avatar, Button, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OperatorAccessTag } from "@/entities/operator";
import type { Operator } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle } from "@/shared/ui";

/** Шапка профиля (OperatorProfile): «назад к операторам», крупный аватар, ФИО и тег доступа. */
export function ProfileHeader({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button asChild variant="ghost" size="icon" shape="pill">
          <Link
            to={ROUTES.operators}
            aria-label={t("operator_profile.back")}
            title={t("operator_profile.back")}
          >
            <Icon icon={appIcons.back} />
          </Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4 md:gap-6">
        <Avatar name={operator.full_name} size="lg" inactive={operator.status === "disabled"} />
        <div className="flex min-w-0 flex-col items-start gap-2">
          <PageTitle className="md:text-profile-title">{operator.full_name}</PageTitle>
          <OperatorAccessTag access={operator.access} />
        </div>
      </div>
    </div>
  );
}
