import { buttonVariants, Button, Card, LangSwitch } from "@pm/ui";
import type { Locale } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import {
  isEmailSampleVariable,
  isSampleVariable,
  renderTemplate,
} from "@/entities/notification-template";
import type { LocalizedText, NotificationTemplate } from "@/shared/api";
import { LOCALE_OPTIONS } from "@/shared/config/locales";
import { i18n } from "@/shared/i18n";

interface MessagePreviewProps {
  template: NotificationTemplate;
  language: Locale;
  onLanguageChange: (language: Locale) => void;
  canManage: boolean;
  onEdit: () => void;
  onReset: () => void;
}

/** Подставляет примеры значений на языке предпросмотра: Telegram — `notif_samples.*`, письма — `notif_samples_email.*`. */
function renderSample(
  source: string,
  language: Locale,
  channel: NotificationTemplate["channel"],
): string {
  const sample = i18n.getFixedT(language);
  return renderTemplate(source, (name) => {
    if (channel === "email") {
      return isEmailSampleVariable(name) ? sample(`notif_samples_email.${name}`) : null;
    }
    return isSampleVariable(name) ? sample(`notif_samples.${name}`) : null;
  });
}

function pick(text: LocalizedText | null, language: Locale): string | null {
  return text ? text[language] : null;
}

/** «Как выглядит сообщение»: пузырь чата с подставленными примерами (Telegram) или тема и текст письма, смена языка, правка и сброс. */
export function MessagePreview({
  template,
  language,
  onLanguageChange,
  canManage,
  onEdit,
  onReset,
}: MessagePreviewProps) {
  const { t } = useTranslation();
  const subject = pick(template.subject, language);
  const body = renderSample(template.body[language], language, template.channel);
  const button = pick(template.button, language);
  const isEmail = template.channel === "email";
  return (
    <Card className="gap-3" aria-label={t("notif_templates.preview_title")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-body-strong">{t("notif_templates.preview_title")}</h3>
        <LangSwitch
          aria-label={t("notif_templates.message_language")}
          options={LOCALE_OPTIONS}
          value={language}
          onValueChange={onLanguageChange}
        />
      </div>
      <p className="text-label text-text-secondary">
        {t(`notif_templates.events.${template.event}.name`)}
      </p>
      <div className="flex flex-col gap-2 rounded-card bg-surface-2 p-4">
        {subject ? (
          <p className="text-body-strong break-words">
            {renderSample(subject, language, template.channel)}
          </p>
        ) : null}
        <div
          className={
            isEmail
              ? "text-body break-words whitespace-pre-line"
              : "self-start rounded-card bg-surface-1 p-3 text-body break-words whitespace-pre-line"
          }
        >
          {body}
        </div>
        {button ? (
          <span className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {renderSample(button, language, template.channel)}
          </span>
        ) : null}
      </div>
      {canManage ? (
        <div className="flex flex-wrap items-center gap-x-6">
          <Button variant="link" onClick={onEdit}>
            {t("notif_templates.edit")}
          </Button>
          {template.is_customized ? (
            <Button variant="link" onClick={onReset}>
              {t("notif_templates.reset")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
