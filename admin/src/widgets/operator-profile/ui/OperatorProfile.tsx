import { Card, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperator, type OperatorAction } from "@/entities/operator";
import { OperatorAccessPanel, OperatorActionConfirm } from "@/features/operator-access";
import { InvitationLinkDialog } from "@/features/operator-invitation-link";
import type { Operator, OperatorWithInvitation } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { PROFILE_TABS, useProfileTab } from "../model/profile-tab";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileMarkets } from "./ProfileMarkets";
import { ProfileStats } from "./ProfileStats";
import { VisitCalendar } from "./VisitCalendar";

interface PendingAction {
  action: OperatorAction;
  operator: Operator;
}

/**
 * Профиль оператора (OperatorProfile, AD-5.09): в шапке — кто это и что с ним сейчас, ниже три вкладки:
 * «Маркеты» (что собирает и что закреплено), «Статистика» (период, показатели, календарь визитов)
 * и «Доступ» (ссылка, архив, журнал). Открытая вкладка — в адресе.
 * Нет оператора (404) или чужой регион (403) — ошибка во всю область.
 */
export function OperatorProfile({ operatorId }: { operatorId: string }) {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useOperator(operatorId);
  const [tab, setTab] = useProfileTab();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [issued, setIssued] = useState<OperatorWithInvitation | null>(null);

  if (isPending) {
    return <Skeleton role="status" aria-label={t("common.loading")} className="h-96" />;
  }
  if (error) {
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <ProfileHeader operator={data} />
      <Tabs value={tab} onValueChange={setTab} className="gap-6">
        <TabsList aria-label={t("operator_profile.tabs")}>
          {PROFILE_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`operator_profile.tab_${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="markets">
          <ProfileMarkets operator={data} />
        </TabsContent>
        <TabsContent value="stats">
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-10">
            <ProfileStats operatorId={data.id} />
            <VisitCalendar operatorId={data.id} />
          </div>
        </TabsContent>
        <TabsContent value="access">
          <Card className="max-w-3xl gap-4 p-4 md:p-5">
            <OperatorAccessPanel
              operator={data}
              onAction={(action, operator) => setPending({ action, operator })}
            />
          </Card>
        </TabsContent>
      </Tabs>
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
