import { EmptyState, GroupList, GroupListTitle } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { useMySessions } from "../api/use-sessions";
import { RevokeOthersButton } from "./RevokeOthersButton";
import { SessionRow } from "./SessionRow";

const SKELETON_ROWS = 2;

/** Блок «Активные сеансы» профиля: загрузка, ошибка, список и «Завершить все остальные». */
export function SessionsSection() {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useMySessions();

  let body;
  if (isPending) {
    body = <RowsSkeleton rows={SKELETON_ROWS} />;
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  } else if (data.length === 0) {
    body = <EmptyState title={t("sessions.empty")} />;
  } else {
    body = (
      <>
        <GroupList>
          {data.map((session) => (
            <SessionRow key={session.id} session={session} />
          ))}
        </GroupList>
        {data.some((session) => !session.current) ? (
          <div className="mt-4">
            <RevokeOthersButton />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <section aria-labelledby="sessions-title">
      <GroupListTitle id="sessions-title">{t("sessions.title")}</GroupListTitle>
      {body}
    </section>
  );
}
