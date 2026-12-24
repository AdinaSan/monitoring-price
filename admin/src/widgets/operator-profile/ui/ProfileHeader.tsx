import { appIcons, Avatar, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OperatorAccessTag, useCanManageOperators } from "@/entities/operator";
import { EditOperatorDialog } from "@/features/edit-operator";
import type { Operator } from "@/shared/api";
import { useOperatorsPath } from "@/entities/session";
import { PageTitle } from "@/shared/ui";

/** Шапка профиля (OperatorProfile): «назад к операторам», крупный аватар, ФИО, тег доступа и «Изменить». */
export function ProfileHeader({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  const operatorsPath = useOperatorsPath();
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button asChild variant="ghost" size="icon" shape="pill">
          <Link
            to={operatorsPath}
            aria-label={t("operator_profile.back")}
            title={t("operator_profile.back")}
          >
            <Icon icon={appIcons.back} />
          </Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4 md:gap-6">
        <Avatar name={operator.full_name} size="lg" inactive={operator.status === "disabled"} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <PageTitle size="sub">{operator.full_name}</PageTitle>
          <OperatorAccessTag access={operator.access} />
        </div>
        {canManage ? (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Icon icon={appIcons.edit} />
            {t("operators.action_edit")}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <EditOperatorDialog operator={operator} onClose={() => setEditing(false)} />
      ) : null}
    </div>
  );
}
