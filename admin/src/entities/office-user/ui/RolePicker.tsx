import { ChoiceGroup, type ChoiceOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ADMIN_ROLES, type AdminRole } from "@/shared/api";

interface RolePickerProps {
  value: AdminRole;
  onChange: (role: AdminRole) => void;
  disabled?: boolean;
}

/** Выбор роли строками-радио с описанием (RolesAssign): менеджер, утверждающий, суперадмин. */
export function RolePicker({ value, onChange, disabled }: RolePickerProps) {
  const { t } = useTranslation();
  const options: ChoiceOption<AdminRole>[] = ADMIN_ROLES.map((role) => ({
    value: role,
    label: t(`roles.${role}`),
    meta: t(`role_desc.${role}`),
    disabled,
  }));
  return (
    <ChoiceGroup
      aria-label={t("staff.role")}
      options={options}
      value={value}
      onValueChange={onChange}
    />
  );
}
