import {
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { STAFF_STATUS_TAG, StaffIdentity } from "@/entities/office-user";
import { ROLE_TAG_STATUS } from "@/entities/session";
import type { OfficeUser } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { lastLogin, staffRegions } from "../model/staff-format";
import { StaffRowMenu, type StaffAction } from "./StaffRowMenu";

interface StaffTableProps {
  users: readonly OfficeUser[];
  onAction: (action: StaffAction, user: OfficeUser) => void;
}

/** Таблица сотрудников для широких экранов (Roles): сотрудник, роль, регионы, статус, последний вход, действия. */
export function StaffTable({ users, onAction }: StaffTableProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard className="relative">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("staff.col_user")}</TableHead>
            <TableHead>{t("staff.role")}</TableHead>
            <TableHead>{t("staff.col_regions")}</TableHead>
            <TableHead>{t("staff.col_status")}</TableHead>
            <TableHead>{t("staff.col_last_login")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("staff.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} inactive={user.status === "disabled"}>
              <TableCell>
                <StaffIdentity user={user} />
              </TableCell>
              <TableCell>
                <StatusTag status={ROLE_TAG_STATUS[user.role]}>{t(`roles.${user.role}`)}</StatusTag>
              </TableCell>
              <TableCell>{staffRegions(user, locale, t)}</TableCell>
              <TableCell>
                <StatusTag status={STAFF_STATUS_TAG[user.status]}>
                  {t(`staff_status.${user.status}`)}
                </StatusTag>
              </TableCell>
              <TableCell numeric>{lastLogin(user, locale, t)}</TableCell>
              <TableCell className="text-right">
                <StaffRowMenu user={user} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
