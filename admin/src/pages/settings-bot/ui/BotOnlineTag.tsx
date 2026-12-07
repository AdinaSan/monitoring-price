import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useBotStatus } from "@/entities/bot-status";

/** Тег «онлайн» / «не в сети» у строки бота (макет: `kz-tag--checked`); пока статус не пришёл или недоступен — пусто. */
export function BotOnlineTag() {
  const { t } = useTranslation();
  const { data } = useBotStatus();
  if (!data) return null;
  return data.online ? (
    <StatusTag status="checked">{t("bot_settings.status_online")}</StatusTag>
  ) : (
    <StatusTag status="error">{t("bot_settings.status_offline")}</StatusTag>
  );
}
