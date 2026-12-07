import { GroupList, GroupListItem } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { NotificationTemplatesPanel } from "@/widgets/notification-templates-panel";

const BOT_ROWS = ["name", "language", "login"] as const;

/** «Настройки → Телеграм-бот» (AD-4.01): справка о боте, тексты уведомлений операторам и письма офису. */
export function SettingsBotPage() {
  const { t } = useTranslation();
  const intro = (
    <GroupList aria-label={t("bot_settings.about")}>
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
      <PageTitle>{t("sections.settings_bot")}</PageTitle>
      <NotificationTemplatesPanel channel="telegram" intro={intro} />
      <NotificationTemplatesPanel channel="email" />
    </div>
  );
}
