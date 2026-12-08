import { GroupList, GroupListItem } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { NotificationTemplatesPanel } from "@/widgets/notification-templates-panel";
import { BotOnlineTag } from "./BotOnlineTag";
import { useBotLastSeen } from "./use-bot-last-seen";

const BOT_ROWS = ["language", "login"] as const;

/** «Настройки → Телеграм-бот» (AD-4.01, BOT-4.06): справка о боте со статусом «онлайн», тексты уведомлений операторам и письма офису. */
export function SettingsBotPage() {
  const { t } = useTranslation();
  const lastSeen = useBotLastSeen();
  const intro = (
    <GroupList aria-label={t("bot_settings.about")}>
      <GroupListItem
        title={t("bot_settings.row_name_value")}
        meta={[t("bot_settings.row_name"), lastSeen].filter(Boolean).join(" · ")}
        value={<BotOnlineTag />}
      />
      {BOT_ROWS.map((row) => (
        <GroupListItem
          key={row}
          title={t(`bot_settings.row_${row}_value`)}
          meta={t(`bot_settings.row_${row}`)}
        />
      ))}
    </GroupList>
  );
  return (
    <div className="flex flex-col gap-8">
      <PageTitle size="sub">{t("sections.settings_bot")}</PageTitle>
      <NotificationTemplatesPanel channel="telegram" intro={intro} />
      <NotificationTemplatesPanel channel="email" />
    </div>
  );
}
