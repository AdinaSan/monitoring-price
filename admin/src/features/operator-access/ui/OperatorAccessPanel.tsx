import { formatDate } from "@pm/i18n";
import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import {
  availableActions,
  OperatorAccessTag,
  useCanManageOperators,
  type OperatorAction,
} from "@/entities/operator";
import type { Operator } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { AccessJournal } from "./AccessJournal";

interface OperatorAccessPanelProps {
  operator: Operator;
  /** Действие открывает подтверждение на уровне страницы: панель само ничего не меняет. */
  onAction: (action: OperatorAction, operator: Operator) => void;
}

/** Строка пояснения под тегом доступа: Telegram, срок ссылки, причина отсутствия ссылки. */
function useAccessMeta(operator: Operator): string {
  const { t } = useTranslation();
  const { locale } = useLocale();
  switch (operator.access) {
    case "linked":
      return t("operators.meta_linked", { id: operator.telegram_id ?? "—" });
    case "awaiting_activation":
      return t("operators.meta_awaiting", {
        date: operator.invitation
          ? formatDate(operator.invitation.expires_at, locale, "dateTime")
          : "—",
      });
    case "no_invitation":
      return t("operators.meta_no_invitation");
    case "unlinked":
      return t("operators.meta_unlinked");
  }
}

/**
 * Блок «Доступ» профиля оператора (OperatorProfile): тег доступа, срок ссылки, действия (перевыпуск, отзыв,
 * отвязка, восстановление) и журнал. Без `operators.manage` действий нет — только просмотр.
 */
export function OperatorAccessPanel({ operator, onAction }: OperatorAccessPanelProps) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  const meta = useAccessMeta(operator);
  const actions = canManage ? availableActions(operator) : [];

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t("operators.access_section")} className="flex flex-col gap-3">
        <h3 className="text-body-strong">{t("operators.access_section")}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <OperatorAccessTag access={operator.access} />
          <span className="text-label text-text-secondary">{meta}</span>
        </div>
        {actions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <Button key={action} variant="secondary" onClick={() => onAction(action, operator)}>
                {t(`operators.action_${action}`)}
              </Button>
            ))}
          </div>
        ) : null}
      </section>
      <section aria-label={t("operators.journal")} className="flex flex-col gap-3">
        <h3 className="text-body-strong">{t("operators.journal")}</h3>
        <AccessJournal operatorId={operator.id} />
      </section>
    </div>
  );
}
