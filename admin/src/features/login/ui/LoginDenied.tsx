import { appIcons, Avatar, Button, GroupList, GroupListItem, Icon, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { AccessDeniedDetails } from "@/shared/api";

interface LoginDeniedProps {
  details: AccessDeniedDetails;
  /** Логин, которым пытались войти. */
  login: string;
  onAnotherAccount: () => void;
}

/** «Нет доступа» после входа (LoginDenied): причина и контакт суперадмина с `mailto:` / `tel:`. */
export function LoginDenied({ details, login, onAnotherAccount }: LoginDeniedProps) {
  const { t } = useTranslation();
  const { reason, contact } = details;
  const noRole = reason === "no_role";

  return (
    <div className="flex flex-col gap-4">
      <span className="grid size-empty-icon place-items-center rounded-pill bg-surface-2">
        <Icon icon={appIcons.lock} size="lg" />
      </span>
      <h1 className="text-kpi font-bold">
        {noRole ? t("login.denied_no_role_title") : t("login.denied_disabled_title")}
      </h1>
      <p className="text-item text-text-secondary">
        {noRole ? t("login.denied_no_role_text") : t("login.denied_disabled_text")}
      </p>
      <GroupList>
        <div className="flex items-center gap-3 px-4 py-3">
          <Avatar name={login} size="md" />
          <span className="min-w-0 flex-1 break-words text-body-strong">{login}</span>
          <StatusTag status={noRole ? "not-started" : "variant"} icon={false}>
            {noRole ? t("login.denied_no_role_tag") : t("login.denied_disabled_tag")}
          </StatusTag>
        </div>
      </GroupList>
      <div className="flex flex-col gap-2">
        <h2 className="text-body-strong">{t("login.denied_contact")}</h2>
        <GroupList variant="outline">
          <GroupListItem icon={appIcons.user} title={contact.name} />
          <GroupListItem
            asChild
            icon={appIcons.mail}
            title={contact.email}
            meta={t("login.denied_write")}
          >
            <a href={`mailto:${contact.email}`} />
          </GroupListItem>
          {contact.phone ? (
            <GroupListItem
              asChild
              icon={appIcons.phone}
              title={contact.phone}
              meta={t("login.denied_call")}
            >
              <a href={`tel:${contact.phone}`} />
            </GroupListItem>
          ) : null}
        </GroupList>
      </div>
      <Button variant="secondary" block size="lg" onClick={onAnotherAccount}>
        {t("login.other_account")}
      </Button>
    </div>
  );
}
