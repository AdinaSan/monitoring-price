import { GroupListTitle, toast } from "@pm/ui";
import type { Locale } from "@pm/i18n";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNotificationTemplates, useToggleTemplate } from "@/entities/notification-template";
import { useCanManageSettings } from "@/entities/session";
import { TemplateDialog } from "@/features/edit-notification-template";
import { ResetTemplateConfirm } from "@/features/reset-notification-template";
import {
  describeError,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationTemplate,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ListState } from "@/shared/ui";
import { MessagePreview } from "./MessagePreview";
import { NotificationRow } from "./NotificationRow";

interface NotificationTemplatesPanelProps {
  channel: NotificationChannel;
  /** Статичные строки над списком (бот, язык, вход) — только у Telegram. */
  intro?: ReactNode;
}

/**
 * Уведомления одного канала: слева список с переключателями, справа пример сообщения с правкой текста;
 * на телефоне и планшете пример идёт под списком. Менять может только `settings.manage`.
 */
export function NotificationTemplatesPanel({ channel, intro }: NotificationTemplatesPanelProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageSettings();
  const templates = useNotificationTemplates(channel);
  const toggle = useToggleTemplate(channel);
  const [selectedEvent, setSelectedEvent] = useState<NotificationEvent | null>(null);
  const [language, setLanguage] = useState<Locale>(locale);
  const [editing, setEditing] = useState<NotificationTemplate | null>(null);
  const [resetting, setResetting] = useState<NotificationTemplate | null>(null);

  const selected =
    templates.data?.find((item) => item.event === selectedEvent) ?? templates.data?.[0];
  const titleId = `notif-${channel}-title`;

  const onToggle = async (template: NotificationTemplate, isEnabled: boolean) => {
    try {
      await toggle.mutateAsync({ event: template.event, isEnabled });
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <section
      aria-labelledby={titleId}
      className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {intro}
        <div>
          <GroupListTitle id={titleId}>{t(`notif_templates.title_${channel}`)}</GroupListTitle>
          <p className="-mt-2 mb-3 text-body text-text-secondary">
            {t(`notif_templates.lead_${channel}`)}
          </p>
          <ListState
            isPending={templates.isPending}
            error={templates.error}
            onRetry={() => void templates.refetch()}
            items={templates.data}
            isFiltered={false}
            onReset={() => undefined}
            emptyTitle={t("notif_templates.empty_title")}
            emptyText={t("notif_templates.empty_text")}
            emptyAction={null}
          >
            {(items) => (
              <ul className="overflow-hidden rounded-card border border-border bg-surface-1">
                {items.map((template) => (
                  <NotificationRow
                    key={template.event}
                    template={template}
                    selected={template.event === selected?.event}
                    canToggle={canManage}
                    onToggle={(item, isEnabled) => void onToggle(item, isEnabled)}
                    onShow={(item) => setSelectedEvent(item.event)}
                  />
                ))}
              </ul>
            )}
          </ListState>
        </div>
      </div>
      {selected ? (
        <MessagePreview
          template={selected}
          language={language}
          onLanguageChange={setLanguage}
          canManage={canManage}
          onEdit={() => setEditing(selected)}
          onReset={() => setResetting(selected)}
        />
      ) : null}
      {editing ? <TemplateDialog template={editing} onClose={() => setEditing(null)} /> : null}
      <ResetTemplateConfirm template={resetting} onClose={() => setResetting(null)} />
    </section>
  );
}
