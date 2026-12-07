import { formatDate } from "@pm/i18n";
import { Button, ResponsiveDialog, Skeleton } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  availableActions,
  OperatorAccessTag,
  OperatorIdentity,
  useCanManageOperators,
  useOperator,
  type OperatorAction,
} from "@/entities/operator";
import { regionName } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";
import { AccessJournal } from "./AccessJournal";

interface OperatorAccessSheetProps {
  operatorId: string;
  /** Дополнительные разделы профиля (маркеты оператора) — собираются на уровне виджета. */
  extra?: (operator: Operator) => ReactNode;
  onClose: () => void;
  /** Действие закрывает лист и открывает подтверждение: два слоя друг над другом не складываем. */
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

function AccessBody({
  operator,
  onAction,
  extra,
}: {
  operator: Operator;
  onAction: OperatorAccessSheetProps["onAction"];
  extra: OperatorAccessSheetProps["extra"];
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageOperators();
  const meta = useAccessMeta(operator);
  const actions = canManage ? availableActions(operator) : [];

  return (
    <div className="flex flex-col gap-6">
      <OperatorIdentity operator={operator} />
      <p className="text-body text-text-secondary">{regionName(operator.region, locale)}</p>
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
      {extra?.(operator)}
      <section aria-label={t("operators.journal")} className="flex flex-col gap-3">
        <h3 className="text-body-strong">{t("operators.journal")}</h3>
        <AccessJournal operatorId={operator.id} />
      </section>
    </div>
  );
}

/**
 * Доступ оператора (часть OperatorProfile; полный профиль — AD-5.09): тег доступа, срок ссылки, действия
 * и журнал. Окно на десктопе, шторка на телефоне. Без `operators.manage` действий нет — только просмотр.
 */
export function OperatorAccessSheet({
  operatorId,
  onClose,
  onAction,
  extra,
}: OperatorAccessSheetProps) {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useOperator(operatorId);
  let body;
  if (isPending) body = <Skeleton className="h-40" />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else body = <AccessBody operator={data} onAction={onAction} extra={extra} />;

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={t("operators.sheet_title")}
      closeLabel={t("header.close")}
      size="lg"
    >
      {body}
    </ResponsiveDialog>
  );
}
