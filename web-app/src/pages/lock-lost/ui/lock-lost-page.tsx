import { Link, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, Button, EmptyState, appIcons } from "@pm/ui";
import { ROUTES, paths } from "@/app/routes";
import { useTasksQuery } from "@/entities/task";
import { TakeTaskSheets, useTakeFlow } from "@/features/take-task";

/**
 * «Блокировка истекла» (макет StateScreen, состояние lock): маркет освободился, внесённые данные сохранены.
 * «Занять маркет снова» — обычный `take`: если маркет уже занят другим, откроется шторка «Маркет занят».
 */
export function LockLostPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "" } = useParams();
  const { data } = useTasksQuery();
  const flow = useTakeFlow({
    onTaken: (task) => void navigate(paths.skuList(task.id), { replace: true }),
  });
  const task = [...(data?.assigned ?? []), ...(data?.free ?? [])].find(
    (item) => item.id === taskId,
  );

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1 pb-safe">
      <EmptyState
        className="my-auto"
        icon={appIcons.timer}
        tone="warning"
        title={t("app.lock_lost.title")}
        description={t("app.lock_lost.text")}
        actions={
          <Button
            disabled={!task}
            loading={flow.pendingTaskId !== null}
            onClick={() => task && void flow.take(task)}
          >
            {t("app.lock_lost.retake")}
          </Button>
        }
      />
      {flow.notice ? (
        <Banner variant="warning" className="mx-4">
          {flow.notice.text}
        </Banner>
      ) : null}
      <div className="flex flex-col gap-2 px-4 pb-4">
        <Button asChild variant="secondary" size="lg">
          <Link to={ROUTES.tasks} replace>
            {t("app.states.to_tasks")}
          </Link>
        </Button>
      </div>
      <TakeTaskSheets flow={flow} onChooseAnother={() => void navigate(ROUTES.tasks)} />
    </main>
  );
}
