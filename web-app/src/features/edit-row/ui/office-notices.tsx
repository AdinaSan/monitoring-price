import { useTranslation } from "react-i18next";
import { Banner, appIcons } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";
import { OfficeMessage } from "./office-message";

export interface OfficeNoticesProps {
  row: AppRow;
}

/**
 * Что офис сообщил по строке: «На доработке» — причина и комментарий возврата с подсказкой, что делать
 * (макет CardRework); «Проверено офисом» — плашка «только чтение» и благодарность «Спасибо» (CardThanks).
 */
export function OfficeNotices({ row }: OfficeNoticesProps) {
  const { t } = useTranslation();
  const reason = row.office_return_reason;
  const thanks = row.office_thanks;

  return (
    <>
      {row.status === "rework" && (row.office_comment || reason) ? (
        <>
          <OfficeMessage
            title={t("app.card.office_comment")}
            author={row.office_comment_author}
            at={row.office_comment_at}
          >
            {reason ? (
              <span>
                <b>{t("app.card.rework_reason")}:</b> {t(`app.card.return_reasons.${reason}`)}
              </span>
            ) : null}
            {row.office_comment ? <p>{row.office_comment}</p> : null}
          </OfficeMessage>
          <p className="text-label text-text-secondary">{t("app.card.rework_hint")}</p>
        </>
      ) : null}
      {thanks ? (
        <OfficeMessage title={t("app.card.thanks_title")} author={thanks.author} at={thanks.at}>
          <p>{thanks.comment ?? t("app.card.thanks_message")}</p>
        </OfficeMessage>
      ) : null}
      {row.status === "office_checked" ? (
        <Banner variant="info" icon={appIcons.lock} title={t("row_status.office_checked")}>
          {t("app.card.office_locked")}
        </Banner>
      ) : null}
    </>
  );
}
