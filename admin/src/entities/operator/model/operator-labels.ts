import type { StatusTagProps } from "@pm/ui";
import type { Operator, OperatorAccess } from "@/shared/api";

/** Колонка «Доступ» (Operators): слово + цвет, как в макете. */
export const ACCESS_TAG: Record<OperatorAccess, StatusTagProps["status"]> = {
  linked: "checked",
  awaiting_activation: "in-progress",
  no_invitation: "not-started",
  unlinked: "variant",
};

/** Действия над доступом оператора, которые офис видит в меню и в листе доступа. */
export type OperatorAction = "reissue" | "revoke_link" | "unlink" | "restore";

/**
 * Какие действия доступны в текущем состоянии (правила бэкенда):
 * перевыпуск — только `invited`; отзыв ссылки — пока она действует; отвязка — не отвязанному; восстановление — отвязанному.
 */
export function availableActions(operator: Operator): OperatorAction[] {
  switch (operator.status) {
    case "invited":
      return operator.access === "awaiting_activation"
        ? ["reissue", "revoke_link", "unlink"]
        : ["reissue", "unlink"];
    case "active":
      return ["unlink"];
    case "disabled":
      return ["restore"];
  }
}
