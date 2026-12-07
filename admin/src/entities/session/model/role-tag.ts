import type { StatusTagProps } from "@pm/ui";
import type { AdminRole } from "@/shared/api";

/** Цвет тега роли; красный не используем (правило кита). */
export const ROLE_TAG_STATUS: Record<AdminRole, StatusTagProps["status"]> = {
  super: "variant",
  manager: "collected",
  approver: "approved",
};
