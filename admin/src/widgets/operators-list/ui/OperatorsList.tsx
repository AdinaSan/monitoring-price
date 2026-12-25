import { appIcons, Button, EmptyState, Icon, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCanManageOperators, useOperatorList, type OperatorAction } from "@/entities/operator";
import { CreateOperatorDialog } from "@/features/create-operator";
import { EditOperatorDialog } from "@/features/edit-operator";
import { InvitationLinkDialog } from "@/features/operator-invitation-link";
import { OperatorActionConfirm } from "@/features/operator-access";
import type { Operator, OperatorWithInvitation } from "@/shared/api";
import { operatorPath } from "@/shared/config/routes";
import { ListPagination, PageTitle, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { useOperatorFilters } from "../model/use-operator-filters";
import { OperatorCards } from "./OperatorCards";
import { OperatorFilters } from "./OperatorFilters";
import type { OperatorMenuAction } from "./OperatorRowMenu";
import { OperatorTable } from "./OperatorTable";

interface PendingAction {
  action: OperatorAction;
  operator: Operator;
}

/**
 * «Операторы» (Operators): вкладки по статусу и поиск на виду, «Доступ» — в «Фильтрах», регион из шапки;
 * таблица или карточки, постраничный вывод. Приглашение — по ссылке («Копировать» / «Поделиться», SMS нет, Q-12).
 * `embedded` — вкладкой в «Настройки → Роли», без заголовка страницы.
 * Состояния: скелет, «никого нет» / «ничего не найдено», ошибка с повтором (403 — «Нет прав»).
 */
export function OperatorsList({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const canManage = useCanManageOperators();
  const { filters, query, update, reset, setPage, isFiltered } = useOperatorFilters();
  const { data, error, isPending, isFetching, refetch } = useOperatorList(query);
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<OperatorWithInvitation | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [editing, setEditing] = useState<Operator | null>(null);
  const navigate = useNavigate();

  const handleAction = (action: OperatorMenuAction, operator: Operator) => {
    if (action === "open") void navigate(operatorPath(operator.id));
    else if (action === "edit") setEditing(operator);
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
    body = (
      <div aria-busy={isFetching} className="flex flex-col gap-4">
        {isMobile ? (
          <OperatorCards operators={data.items} onAction={handleAction} />
        ) : (
          <OperatorTable operators={data.items} onAction={handleAction} compact={embedded} />
        )}
        <ListPagination meta={data.meta} onPage={setPage} />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {embedded ? (
          <p className="flex-1 basis-80 text-body text-text-secondary">{t("operators.note")}</p>
        ) : (
          <PageTitle className="flex-1 basis-80">{t("nav.operators")}</PageTitle>
        )}
        {canManage ? (
          <Button onClick={() => setCreating(true)}>
            <Icon icon={appIcons.add} />
            {t("operators.add")}
          </Button>
        ) : null}
      </div>
      <OperatorFilters values={filters} onChange={update} onReset={reset} />
      {body}
      <CreateOperatorDialog open={creating} onOpenChange={setCreating} onCreated={setIssued} />
      {editing ? <EditOperatorDialog operator={editing} onClose={() => setEditing(null)} /> : null}
      {issued ? <InvitationLinkDialog issued={issued} onClose={() => setIssued(null)} /> : null}
      {pending ? (
        <OperatorActionConfirm
          operator={pending.operator}
          action={pending.action}
          onClose={() => setPending(null)}
          onIssued={setIssued}
        />
      ) : null}
    </section>
  );
}
