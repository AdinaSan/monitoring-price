import { ConfirmSheet } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useBlocker } from "react-router";

/** Уход со страницы с несохранёнными данными — только после подтверждения. */
export function LeaveGuard({ hasUnsaved }: { hasUnsaved: () => boolean }) {
  const { t } = useTranslation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && hasUnsaved(),
  );
  return (
    <ConfirmSheet
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.state === "blocked") blocker.reset();
      }}
      title={t("basket_wizard.leave_title")}
      description={t("basket_wizard.leave_text")}
      confirmLabel={t("basket_wizard.leave_confirm")}
      cancelLabel={t("basket_wizard.leave_stay")}
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
