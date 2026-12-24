import { Banner, Card, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperator, type OperatorAction } from "@/entities/operator";
import { OperatorAccessPanel, OperatorActionConfirm } from "@/features/operator-access";
import { InvitationLinkDialog } from "@/features/operator-invitation-link";
import { OperatorMarkets } from "@/features/operator-markets";
import type { Operator, OperatorWithInvitation } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileInfo } from "./ProfileInfo";
import { ProfileMarkets } from "./ProfileMarkets";
import { ProfileStats } from "./ProfileStats";
import { VisitCalendar } from "./VisitCalendar";

interface PendingAction {
  action: OperatorAction;
  operator: Operator;
}

/**
 * Профиль оператора (OperatorProfile, AD-5.09): информация, доступ (ссылка, отвязка, журнал), маркеты за волну
 * и назначения, статистика за период и календарь визитов. Две колонки с `lg`, ниже — одна.
 * Нет оператора (404) или чужой регион (403) — ошибка во всю область.
 */
export function OperatorProfile({ operatorId }: { operatorId: string }) {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useOperator(operatorId);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [issued, setIssued] = useState<OperatorWithInvitation | null>(null);

  if (isPending) {
    return <Skeleton role="status" aria-label={t("common.loading")} className="h-96" />;
  }
  if (error) {
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  }
  const active = data.status !== "disabled";

  return (
    <div className="flex flex-col gap-8">
      <ProfileHeader operator={data} />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          <ProfileInfo operator={data} />
          <Card className="gap-4 p-4 md:p-4">
            <OperatorAccessPanel
              operator={data}
              onAction={(action, operator) => setPending({ action, operator })}
            />
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <ProfileMarkets operator={data} />
          {active ? (
            <div className="flex flex-col gap-6">
              <OperatorMarkets operator={data} />
            </div>
          ) : (
            <Banner variant="info" title={t("operator_markets.disabled_title")}>
              {t("operator_markets.disabled_text")}
            </Banner>
          )}
          <ProfileStats operatorId={data.id} />
          <VisitCalendar operatorId={data.id} />
        </div>
      </div>
      {pending ? (
        <OperatorActionConfirm
          operator={pending.operator}
          action={pending.action}
          onClose={() => setPending(null)}
          onIssued={setIssued}
        />
      ) : null}
      {issued ? <InvitationLinkDialog issued={issued} onClose={() => setIssued(null)} /> : null}
    </div>
  );
}
