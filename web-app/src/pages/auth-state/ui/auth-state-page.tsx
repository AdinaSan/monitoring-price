import { useTranslation } from "react-i18next";
import { Button, EmptyState, Icon, appIcons } from "@pm/ui";
import type { RevokedContact } from "@/shared/api/app";
import { closeMiniApp } from "@/shared/lib/telegram";
import type { SessionGate } from "@/entities/session";
import { TopBar } from "@/widgets/top-bar";

export interface AuthStatePageProps {
  gate: SessionGate;
  /** «Повторить» на экране «Нет связи». */
  onRetry: () => void;
}

const NON_PHONE_CHARS = /[^\d+]/g;

function telHref(phone: string): string {
  return `tel:${phone.replace(NON_PHONE_CHARS, "")}`;
}

function ContactBlock({ contact }: { contact: RevokedContact }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-label text-text-secondary">{t("app.auth.revoked_contact")}</span>
      <span className="text-body-strong">{contact.name}</span>
      {contact.phone ? (
        <Button asChild variant="secondary" className="mt-2">
          <a href={telHref(contact.phone)}>{contact.phone}</a>
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Экраны-заглушки входа: не зарегистрирован, доступ отключён (макет StateRevoked),
 * «откройте заново из бота» и «нет связи». Над ними — переключатель языка, как в макете StateScreen.
 */
export function AuthStatePage({ gate, onRetry }: AuthStatePageProps) {
  const { t } = useTranslation();
  const closeButton = <Button onClick={closeMiniApp}>{t("app.auth.close")}</Button>;

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1 pb-safe">
      <TopBar />
      {gate.kind === "network" ? (
        <EmptyState
          className="my-auto"
          icon={appIcons.offline}
          title={t("app.auth.network_title")}
          description={t("app.auth.network_text")}
          actions={
            <Button onClick={onRetry}>
              <Icon icon={appIcons.refresh} size="sm" />
              {t("app.auth.retry")}
            </Button>
          }
        />
      ) : null}
      {gate.kind === "not-registered" ? (
        <EmptyState
          className="my-auto"
          icon={appIcons.lock}
          title={t("app.auth.not_registered_title")}
          description={t("app.auth.not_registered_text")}
          actions={closeButton}
        />
      ) : null}
      {gate.kind === "reopen" ? (
        <EmptyState
          className="my-auto"
          icon={appIcons.lock}
          title={t("app.auth.reopen_title")}
          description={t("app.auth.reopen_text")}
          actions={closeButton}
        />
      ) : null}
      {gate.kind === "revoked" ? (
        <EmptyState
          className="my-auto"
          icon={appIcons.lock}
          title={t("app.auth.revoked_title")}
          description={t("app.auth.revoked_text")}
          actions={gate.contact ? <ContactBlock contact={gate.contact} /> : null}
        />
      ) : null}
    </main>
  );
}
