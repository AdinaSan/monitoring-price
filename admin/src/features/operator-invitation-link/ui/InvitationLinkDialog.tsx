import { formatDate } from "@pm/i18n";
import { appIcons, Banner, Button, Icon, Input, ResponsiveDialog, toast } from "@pm/ui";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { OperatorWithInvitation } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { copyText } from "@/shared/lib/clipboard";
import { canShare, shareContent } from "@/shared/lib/share";

interface InvitationLinkDialogProps {
  issued: OperatorWithInvitation;
  onClose: () => void;
}

/**
 * Ссылка-приглашение сразу после создания, перевыпуска или восстановления (OperatorProfile, Q-12: SMS нет).
 * Ссылку API отдаёт один раз, поэтому окно объясняет это и срок действия (из ответа). «Копировать» — Clipboard API
 * с запасным способом; «Поделиться» — Web Share API, там где его нет, кнопки нет.
 */
export function InvitationLinkDialog({ issued, onClose }: InvitationLinkDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { operator, invitation } = issued;
  const fieldRef = useRef<HTMLInputElement>(null);

  const handleCopy = async () => {
    const copied = await copyText(invitation.link);
    if (copied) {
      toast.success(t("operators.link_copied"));
      return;
    }
    fieldRef.current?.select();
    toast.error(t("operators.link_copy_failed"));
  };

  const handleShare = async () => {
    try {
      await shareContent({
        title: t("operators.share_title"),
        text: t("operators.share_text", { name: operator.full_name }),
        url: invitation.link,
      });
    } catch {
      toast.error(t("operators.link_share_failed"));
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={t("operators.link_title")}
      description={t("operators.link_description", { name: operator.full_name })}
      closeLabel={t("header.close")}
      footer={
        <>
          <Button onClick={() => void handleCopy()}>
            <Icon icon={appIcons.copy} />
            {t("operators.copy")}
          </Button>
          {canShare() ? (
            <Button variant="secondary" onClick={() => void handleShare()}>
              <Icon icon={appIcons.send} />
              {t("operators.share")}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {t("operators.link_done")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input
          ref={fieldRef}
          readOnly
          aria-label={t("operators.link_label")}
          value={invitation.link}
          onFocus={(event) => event.currentTarget.select()}
          className="tnum"
        />
        <Banner variant="info" title={t("operators.link_once_title")}>
          <span>
            {t("operators.link_once_text", {
              hours: invitation.ttl_hours,
              date: formatDate(invitation.expires_at, locale, "dateTime"),
            })}
          </span>
        </Banner>
      </div>
    </ResponsiveDialog>
  );
}
