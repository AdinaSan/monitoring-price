import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, appIcons } from "@pm/ui";
import { ROUTES } from "@/app/routes";

import { isSystemStateKind, type SystemStateKind } from "./model/kinds";

export interface SystemStatePageProps {
  /** Вид состояния; на роуте берётся из параметра `:kind`. */
  kind?: SystemStateKind;
}

/** Системное состояние: иконка, заголовок, пояснение и возврат к заданиям. */
export function SystemStatePage({ kind }: SystemStatePageProps) {
  const { t } = useTranslation();
  const { kind: routeKind } = useParams();
  const resolved: SystemStateKind =
    kind ?? (isSystemStateKind(routeKind) ? routeKind : "not-found");

  const content = {
    "outside-telegram": {
      title: t("app.states.outside_telegram_title"),
      text: t("app.states.outside_telegram_text"),
    },
    revoked: { title: t("app.states.revoked_title"), text: t("app.states.revoked_text") },
    "not-found": { title: t("common.page_not_found"), text: t("app.states.not_found_text") },
  }[resolved];

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <EmptyState
        className="my-auto"
        icon={resolved === "not-found" ? appIcons.searchEmpty : appIcons.lock}
        tone={resolved === "revoked" ? "error" : "neutral"}
        title={content.title}
        description={content.text}
        actions={
          resolved === "outside-telegram" ? null : (
            <Button asChild>
              <Link to={ROUTES.tasks}>{t("app.states.to_tasks")}</Link>
            </Button>
          )
        }
      />
    </main>
  );
}
