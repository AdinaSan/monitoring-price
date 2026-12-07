import { Link, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, Button, EmptyState, appIcons } from "@pm/ui";
import { ROUTES, paths } from "@/app/routes";
import { countQueuedTaskRows } from "@/entities/sku";
import { useTasksQuery } from "@/entities/task";
import { TakeTaskSheets, useTakeFlow } from "@/features/take-task";
import { useOnline } from "@/shared/lib/network";
import { useLiveQuery } from "@/shared/lib/offline-db";

/**
 * «Блокировка истекла» (макет StateScreen, состояния lock и offline): маркет освободился, внесённые данные
 * сохранены. Без связи или с неотправленными правками — вариант StateLockOffline: «N цен сохранены на
 * телефоне». «Занять маркет снова» — обычный `take` (нужна связь): если маркет уже занят другим, откроется
 * шторка «Маркет занят».
 */
export function LockLostPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "" } = useParams();
  const online = useOnline();
  const queued = useLiveQuery(() => countQueuedTaskRows(taskId), [taskId]) ?? 0;
  const { data } = useTasksQuery();
  const flow = useTakeFlow({
    onTaken: (task) => void navigate(paths.skuList(task.id), { replace: true }),
  });
  const task = [...(data?.assigned ?? []), ...(data?.free ?? [])].find(
    (item) => item.id === taskId,
  );
  const offline = !online || queued > 0;

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1 pb-safe">
      <EmptyState
        className="my-auto"
        icon={appIcons.timer}
        tone="warning"
        title={t(offline ? "app.lock_lost.offline_title" : "app.lock_lost.title")}
        description={t(offline ? "app.lock_lost.offline_text" : "app.lock_lost.text")}
        actions={
          <Button
            disabled={!task || !online}
            loading={flow.pendingTaskId !== null}
            onClick={() => task && void flow.take(task)}
          >
            {t("app.lock_lost.retake")}
          </Button>
        }
      />
      {queued > 0 ? (
        <Banner
          variant="offline"
          className="mx-4"
          title={t("app.lock_lost.saved_prices", { count: queued })}
        >
          {t("app.lock_lost.saved_prices_hint")}
        </Banner>
      ) : null}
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
