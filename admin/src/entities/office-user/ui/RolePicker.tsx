import { ChoiceGroup, type ChoiceOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ADMIN_ROLES, type AdminRole } from "@/shared/api";
import type { PersonRole } from "../model/person-roles";

interface RoleChoiceProps<Role extends PersonRole> {
  roles: readonly Role[];
  value: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
}

/** Выбор роли строками-радио с описанием (RolesAssign). */
export function RoleChoice<Role extends PersonRole>({
  roles,
  value,
  onChange,
  disabled,
}: RoleChoiceProps<Role>) {
  const { t } = useTranslation();
  const text = (role: PersonRole) => ({
    label: t(`roles.${role}`),
    meta: t(`role_desc.${role}`),
  });
  const options: ChoiceOption<Role>[] = roles.map((role) => ({
    value: role,
    ...text(role),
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

type RolePickerProps = Omit<RoleChoiceProps<AdminRole>, "roles">;

/** Роль сотрудника офиса: менеджер, утверждающий, суперадмин. */
export function RolePicker(props: RolePickerProps) {
  return <RoleChoice roles={ADMIN_ROLES} {...props} />;
}
