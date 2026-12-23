import { ADMIN_ROLES } from "@/shared/api";

/** Кого добавляем: роль офиса или оператор (бот и Mini App). */
export const PERSON_ROLES = ["operator", ...ADMIN_ROLES] as const;
export type PersonRole = (typeof PERSON_ROLES)[number];
