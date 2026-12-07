import { appIcons, Button, EmptyState, Icon, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCanManageOperators, useOperatorList, type OperatorAction } from "@/entities/operator";
import { CreateOperatorDialog } from "@/features/create-operator";
import { InvitationLinkDialog } from "@/features/operator-invitation-link";
import { OperatorAccessSheet, OperatorActionConfirm } from "@/features/operator-access";
import type { Operator, OperatorWithInvitation } from "@/shared/api";
import { ListPagination, PageTitle, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { useOperatorFilters } from "../model/use-operator-filters";
import { OperatorCards } from "./OperatorCards";
import { OperatorFilters } from "./OperatorFilters";
import type { OperatorMenuAction } from "./OperatorRowMenu";
import { OperatorTable } from "./OperatorTable";
import { OperatorMarkets } from "@/features/operator-markets";

interface PendingAction {
  action: OperatorAction;
  operator: Operator;
}

/**
 * «Операторы» (Operators): вкладки по статусу, поиск, фильтр «Доступ», регион из шапки; таблица или карточки,
 * постраничный вывод. Приглашение — по ссылке («Копировать» / «Поделиться», SMS нет, Q-12).
 * Состояния: скелет, «никого нет» / «ничего не найдено», ошибка с повтором (403 — «Нет прав»).
 */
export function OperatorsList() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageOperators();
  const { filters, query, update, reset, setPage, isFiltered } = useOperatorFilters();
  const { data, error, isPending, isFetching, refetch } = useOperatorList(query);
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<OperatorWithInvitation | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [sheetId, setSheetId] = useState<string | null>(null);

  const handleAction = (action: OperatorMenuAction, operator: Operator) => {
    if (action === "open") setSheetId(operator.id);
    else setPending({ action, operator });
  };

  let body;
  if (isPending) {
    body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  } else if (data.items.length === 0) {
    body = isFiltered ? (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("operators.empty_filtered_title")}
        description={t("operators.empty_filtered_text")}
        actions={
          <Button variant="secondary" onClick={reset}>
            {t("operators.reset_filters")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={appIcons.users}
        title={t("operators.empty_title")}
        description={t("operators.empty_text")}
        actions={
          canManage ? <Button onClick={() => setCreating(true)}>{t("operators.add")}</Button> : null
        }
      />
    );
  } else {
    const List = isMobile ? OperatorCards : OperatorTable;
    body = (
      <div aria-busy={isFetching} className="flex flex-col gap-4">
        <List operators={data.items} onAction={handleAction} />
        <ListPagination meta={data.meta} onPage={setPage} />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle className="flex-1 basis-80">{t("nav.operators")}</PageTitle>
        {canManage ? (
          <Button onClick={() => setCreating(true)}>
            <Icon icon={appIcons.add} />
            {t("operators.add")}
          </Button>
        ) : null}
      </div>
      <OperatorFilters values={filters} onChange={update} />
      {body}
      <CreateOperatorDialog open={creating} onOpenChange={setCreating} onCreated={setIssued} />
      {issued ? <InvitationLinkDialog issued={issued} onClose={() => setIssued(null)} /> : null}
      {pending ? (
        <OperatorActionConfirm
          operator={pending.operator}
          action={pending.action}
          onClose={() => setPending(null)}
          onIssued={setIssued}
        />
      ) : null}
      {sheetId ? (
        <OperatorAccessSheet
          extra={(operator) =>
            operator.status === "disabled" ? null : <OperatorMarkets operator={operator} />
          }
          operatorId={sheetId}
          onClose={() => setSheetId(null)}
          onAction={(action, operator) => {
            setSheetId(null);
            setPending({ action, operator });
          }}
        />
      ) : null}
    </section>
  );
}
