import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { RolesMatrix } from "@/shared/api";
import { PERMISSION_TEXT_KEY } from "../model/permission-keys";
import { PermissionMark } from "./PermissionMark";

/** Матрица для широких экранов (RolesMatrix): строки — права, столбцы — роли, последняя строка — охват регионов. */
export function MatrixTable({ matrix }: { matrix: RolesMatrix }) {
  const { t } = useTranslation();
  return (
    <TableCard className="relative">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("matrix.col_action")}</TableHead>
            {matrix.roles.map((role) => (
              <TableHead key={role.role} className="text-center">
                {t(`roles.${role.role}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {matrix.permissions.map((permission) => (
            <TableRow key={permission}>
              <TableCell>
                <span className="flex flex-col">
                  <span>{t(`permission_names.${PERMISSION_TEXT_KEY[permission]}`)}</span>
                  <span className="text-label text-text-secondary">
                    {t(`permission_hints.${PERMISSION_TEXT_KEY[permission]}`)}
                  </span>
                </span>
              </TableCell>
              {matrix.roles.map((role) => (
                <TableCell key={role.role} className="text-center">
                  <PermissionMark granted={role.permissions.includes(permission)} />
                </TableCell>
              ))}
            </TableRow>
          ))}
          <TableRow>
            <TableCell>{t("matrix.region_scope")}</TableCell>
            {matrix.roles.map((role) => (
              <TableCell key={role.role} className="text-center text-label">
                {t(`matrix.scope_${role.region_scope}`)}
              </TableCell>
            ))}
          </TableRow>
        </TableBody>
      </Table>
    </TableCard>
  );
}
