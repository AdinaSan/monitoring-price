import { formatDate } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { useBotStatus } from "@/entities/bot-status";
import { useLocale } from "@/shared/i18n";

/** Время последнего heartbeat бота («На связи: …») или пояснение, что бот ещё не выходил на связь. */
export function useBotLastSeen(): string | undefined {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { data } = useBotStatus();
  if (!data) return undefined;
  if (data.last_seen_at === null) return t("bot_settings.never_seen");
  return t("bot_settings.last_seen", { time: formatDate(data.last_seen_at, locale, "dateTime") });
}
