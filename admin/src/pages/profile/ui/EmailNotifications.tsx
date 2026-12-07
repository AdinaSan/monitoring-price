import { Banner, ChoiceCheckbox, ChoiceList, GroupListTitle, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useEmailSubscriptions, useToggleEmailSubscription } from "@/entities/email-subscription";
import { useSession } from "@/entities/session";
import { describeError, type EmailEvent } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ListState } from "@/shared/ui";

/**
 * «Уведомления на почту» (MyProfile): только письма, доступные роли сотрудника; переключатель меняется сразу
 * и откатывается, если сервер не принял. Письма уходят на почту из профиля — если её нет, показываем подсказку.
 */
export function EmailNotifications() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const subscriptions = useEmailSubscriptions();
  const toggle = useToggleEmailSubscription();

  const onToggle = async (event: EmailEvent, isEnabled: boolean) => {
    try {
      await toggle.mutateAsync({ event, isEnabled });
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <section aria-labelledby="email-notifications-title">
      <GroupListTitle id="email-notifications-title">{t("profile_email.title")}</GroupListTitle>
      {me.email === "" ? (
        <Banner variant="info" className="mb-3">
          {t("profile_email.no_email")}
        </Banner>
      ) : (
        <p className="mb-3 text-label text-text-secondary">
          {t("profile_email.sent_to", { email: me.email })}
        </p>
      )}
      <ListState
        isPending={subscriptions.isPending}
        error={subscriptions.error}
        onRetry={() => void subscriptions.refetch()}
        items={subscriptions.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("profile_email.empty_title")}
        emptyText={t("profile_email.empty_text")}
        emptyAction={null}
      >
        {(items) => (
          <ChoiceList
            aria-label={t("profile_email.title")}
            className="rounded-card bg-surface-2 px-4"
          >
            {items.map((item) => (
              <ChoiceCheckbox
                key={item.event}
                label={t(`profile_email.events.${item.event}.name`)}
                meta={t(`profile_email.events.${item.event}.hint`)}
                checked={item.is_enabled}
                onCheckedChange={(checked) => void onToggle(item.event, checked === true)}
              />
            ))}
          </ChoiceList>
        )}
      </ListState>
    </section>
  );
}
