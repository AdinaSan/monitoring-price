import { Button, GroupListItem, StatusTag, toast } from "@pm/ui";
import { formatDate } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { describeError, type Session } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useRevokeSession } from "../api/use-revoke-sessions";
import { deviceLabel } from "../model/session-labels";

/**
 * Строка сеанса (MyProfile): устройство, IP и последняя активность; у текущего — тег «Этот»,
 * у остальных — «Завершить». Свой текущий сеанс завершается выходом, отдельной кнопки нет.
 */
export function SessionRow({ session }: { session: Session }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const revoke = useRevokeSession();
  const activity = session.current
    ? t("sessions.now")
    : formatDate(session.last_seen_at, locale, "dateTime");
  const meta = [session.ip, activity].filter((part) => part !== null).join(" · ");

  const handleRevoke = () =>
    revoke.mutate(session.id, {
      onSuccess: () => toast.success(t("sessions.ended")),
      onError: (error) => toast.error(describeError(error, locale)),
    });

  return (
    <GroupListItem
      title={deviceLabel(session) ?? t("sessions.unknown_device")}
      meta={meta}
      value={
        session.current ? (
          <StatusTag status="checked">{t("sessions.current")}</StatusTag>
        ) : (
          <Button
            variant="link"
            loading={revoke.isPending}
            aria-label={`${t("sessions.end")}: ${deviceLabel(session) ?? t("sessions.unknown_device")}`}
            onClick={handleRevoke}
          >
            {t("sessions.end")}
          </Button>
        )
      }
    />
  );
}
