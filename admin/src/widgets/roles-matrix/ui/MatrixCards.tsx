import { Card, CardContent, CardHeader, CardTitle } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { RolesMatrix } from "@/shared/api";
import { PERMISSION_TEXT_KEY } from "../model/permission-keys";
import { PermissionMark } from "./PermissionMark";

/** Матрица для телефона: по карточке на роль — охват регионов и список прав с галочкой/тире. */
export function MatrixCards({ matrix }: { matrix: RolesMatrix }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3">
      {matrix.roles.map((role) => (
        <li key={role.role}>
          <Card>
            <CardHeader>
              <CardTitle>{t(`roles.${role.role}`)}</CardTitle>
              <p className="text-body text-text-secondary">{t(`role_desc.${role.role}`)}</p>
              <p className="text-label">
                {t("matrix.region_scope")}: {t(`matrix.scope_${role.region_scope}`)}
              </p>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col">
                {matrix.permissions.map((permission) => (
                  <li
                    key={permission}
                    className="flex min-h-tap items-center gap-3 border-b border-border py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 text-body">
                      {t(`permission_names.${PERMISSION_TEXT_KEY[permission]}`)}
                    </span>
                    <PermissionMark granted={role.permissions.includes(permission)} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
