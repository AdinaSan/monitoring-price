import { appIcons, Button, EmptyState, Icon, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStaffList } from "@/entities/office-user";
import { EditStaffDialog } from "@/features/edit-staff";
import { InvitationLinkDialog } from "@/features/operator-invitation-link";
import { ResetPasswordDialog } from "@/features/reset-staff-password";
import { StaffStatusConfirm } from "@/features/toggle-staff-status";
import type { OfficeUser, OperatorWithInvitation } from "@/shared/api";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { useStaffFilters } from "../model/use-staff-filters";
import { AddPersonDialog } from "./AddPersonDialog";
import { StaffCards } from "./StaffCards";
import { StaffFilters } from "./StaffFilters";
import { StaffPagination } from "./StaffPagination";
import { StaffTable } from "./StaffTable";
import type { StaffAction } from "./StaffRowMenu";

interface ActiveDialog {
  action: StaffAction;
  user: OfficeUser;
}

/**
 * «Сотрудники офиса» (Roles): фильтры, таблица или карточки, пагинация и все окна действий.
 * Состояния по States: скелет при загрузке, «ничего не найдено» / «сотрудников нет», ошибка с повтором.
 */
export function StaffList({ onOperatorCreated }: { onOperatorCreated: () => void }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { filters, query, update, reset, setPage, isFiltered } = useStaffFilters();
  const { data, error, isPending, isFetching, refetch } = useStaffList(query);
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<OperatorWithInvitation | null>(null);
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const close = () => setDialog(null);
  const handleAction = (action: StaffAction, user: OfficeUser) => setDialog({ action, user });

  let body;
  if (isPending) {
    body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  } else if (data.items.length === 0) {
    body = isFiltered ? (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("staff.empty_filtered_title")}
        description={t("staff.empty_filtered_text")}
        actions={
          <Button variant="secondary" onClick={reset}>
            {t("staff.reset_filters")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={appIcons.users}
        title={t("staff.empty_title")}
        description={t("staff.empty_text")}
        actions={<Button onClick={() => setCreating(true)}>{t("staff.add")}</Button>}
      />
    );
  } else {
    const List = isMobile ? StaffCards : StaffTable;
    body = (
      <div aria-busy={isFetching} className="flex flex-col gap-4">
        <List users={data.items} onAction={handleAction} />
        <StaffPagination meta={data.meta} onPage={setPage} />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4" aria-label={t("staff.tab_staff")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-text-secondary">{t("staff.operators_note")}</p>
        <Button onClick={() => setCreating(true)}>
          <Icon icon={appIcons.add} />
          {t("staff.add")}
        </Button>
      </div>
      <StaffFilters values={filters} onChange={update} />
      {body}
      <AddPersonDialog open={creating} onOpenChange={setCreating} onOperatorCreated={setIssued} />
      {issued ? (
        <InvitationLinkDialog
          issued={issued}
          onClose={() => {
            setIssued(null);
            onOperatorCreated();
          }}
        />
      ) : null}
      {dialog?.action === "edit" ? <EditStaffDialog user={dialog.user} onClose={close} /> : null}
      {dialog?.action === "reset" ? (
        <ResetPasswordDialog user={dialog.user} onClose={close} />
      ) : null}
      {dialog?.action === "status" ? (
        <StaffStatusConfirm user={dialog.user} onClose={close} />
      ) : null}
    </section>
  );
}
