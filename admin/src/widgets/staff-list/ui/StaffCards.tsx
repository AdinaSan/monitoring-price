import { Card, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { STAFF_STATUS_TAG, StaffIdentity } from "@/entities/office-user";
import { ROLE_TAG_STATUS } from "@/entities/session";
import type { OfficeUser } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { lastLogin, staffRegions } from "../model/staff-format";
import { StaffRowMenu, type StaffAction } from "./StaffRowMenu";

interface StaffCardsProps {
  users: readonly OfficeUser[];
  onAction: (action: StaffAction, user: OfficeUser) => void;
}

/** Карточки сотрудников для телефона: вместо таблицы (design-review-S0, П-3). Действия — в шторке снизу. */
export function StaffCards({ users, onAction }: StaffCardsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {users.map((user) => (
        <li key={user.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <StaffIdentity user={user} />
              </div>
              <StaffRowMenu user={user} onAction={onAction} />
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusTag status={ROLE_TAG_STATUS[user.role]}>{t(`roles.${user.role}`)}</StatusTag>
              <StatusTag status={STAFF_STATUS_TAG[user.status]}>
                {t(`staff_status.${user.status}`)}
              </StatusTag>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
              <dt className="text-text-secondary">{t("staff.col_regions")}</dt>
              <dd className="break-words">{staffRegions(user, locale, t)}</dd>
              <dt className="text-text-secondary">{t("staff.col_last_login")}</dt>
              <dd>{lastLogin(user, locale, t)}</dd>
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );
}
