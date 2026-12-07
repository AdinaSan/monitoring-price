import type { StatusTagProps } from "@pm/ui";
import type { UserStatus } from "@/shared/api";

/** Статус доступа сотрудника в виде тега: слово + цвет (цвет не единственный носитель смысла). */
export const STAFF_STATUS_TAG: Record<UserStatus, StatusTagProps["status"]> = {
  active: "checked",
  disabled: "not-started",
};
