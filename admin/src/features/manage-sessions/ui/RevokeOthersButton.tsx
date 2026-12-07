import { Button, ConfirmSheet, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useRevokeOtherSessions } from "../api/use-revoke-sessions";

/** «Завершить все остальные»: подтверждение (шторка на телефоне), затем итог — сколько сеансов закрыто. */
export function RevokeOthersButton() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const revoke = useRevokeOtherSessions();

  const handleConfirm = async () => {
    try {
      const count = await revoke.mutateAsync();
      toast.success(t("sessions.ended_others", { count }));
    } catch (error) {
      toast.error(describeError(error, locale));
      throw error; // окно остаётся открытым для повтора
    }
  };

  return (
    <ConfirmSheet
      variant="destructive"
      title={t("sessions.end_others_title")}
      description={t("sessions.end_others_text")}
      confirmLabel={t("sessions.end_others")}
      cancelLabel={t("actions.cancel")}
      onConfirm={handleConfirm}
      trigger={<Button variant="secondary">{t("sessions.end_others")}</Button>}
    />
  );
}
