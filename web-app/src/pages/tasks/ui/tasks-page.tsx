import { OfflineBanner } from "@/widgets/offline-banner";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, Button, EmptyState, IconButton, Skeleton, appIcons } from "@pm/ui";
import { paths } from "@/app/routes";
import { TaskCard, isHeldByMe, needsTake, useTasksQuery } from "@/entities/task";
import { TakeTaskSheets, useTakeFlow } from "@/features/take-task";
import type { AppTask } from "@/shared/api/contracts/collection";
import { TopBar } from "@/widgets/top-bar";
import { FreeTasks } from "./free-tasks";

const SKELETON_CARDS = [0, 1, 2];

/**
 * Мои задания (WA-3.01, WA-3.02): назначенные карточки и «Можно выбрать самому». Нажатие берёт маркет
 * (`take`) и открывает список; занятый маркет, второй маркет и недоступное задание обрабатывает `useTakeFlow`.
 */
export function TasksPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isPending, isError, isFetching, refetch } = useTasksQuery();
  const flow = useTakeFlow({ onTaken: (task) => void navigate(paths.skuList(task.id)) });

  const select = (task: AppTask) => {
    if (!needsTake(task) || isHeldByMe(task, Date.now())) {
      void navigate(paths.skuList(task.id));
      return;
    }
    void flow.take(task);
  };

  const assigned = data?.assigned ?? [];
  const free = data?.free ?? [];
  const isEmpty = data !== undefined && assigned.length === 0 && free.length === 0;

  return (
    <main className="flex min-h-dvh flex-col gap-5 bg-surface-1 pb-6">
      <TopBar />
      <OfflineBanner />
      <div className="flex items-center justify-between gap-2 px-4">
        <h1 className="text-section-title">{t("app.screens.tasks")}</h1>
        <IconButton
          icon={appIcons.refresh}
          label={t("app.tasks.refresh")}
          disabled={isFetching}
          onClick={() => void refetch()}
        />
      </div>

      {flow.notice ? (
        <Banner
          variant="warning"
          className="mx-4"
          action={
            <Button variant="link" onClick={flow.clearNotice}>
              {t("app.auth.close")}
            </Button>
          }
        >
          {flow.notice.text}
        </Banner>
      ) : null}

      {isPending ? (
        <div className="flex flex-col gap-3 px-4" aria-busy>
          {SKELETON_CARDS.map((id) => (
            <Skeleton key={id} className="h-28 w-full rounded-card" />
          ))}
        </div>
      ) : null}

      {isError && data === undefined ? (
        <EmptyState
          icon={appIcons.offline}
          title={t("app.auth.network_title")}
          description={t("app.auth.network_text")}
          actions={<Button onClick={() => void refetch()}>{t("app.auth.retry")}</Button>}
        />
      ) : null}

      {isEmpty ? (
        <EmptyState
          icon={appIcons.empty}
          title={t("app.tasks.empty_title")}
          description={t("app.tasks.empty_text")}
        />
      ) : null}

      {assigned.length > 0 ? (
        <section className="flex flex-col gap-3 px-4" aria-labelledby="assigned-tasks-title">
          <h2 id="assigned-tasks-title" className="text-item font-bold">
            {t("app.tasks.assigned")}
          </h2>
          {assigned.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              pending={flow.pendingTaskId === task.id}
              onSelect={select}
            />
          ))}
        </section>
      ) : null}

      {free.length > 0 ? (
        <FreeTasks tasks={free} pendingTaskId={flow.pendingTaskId} onSelect={select} />
      ) : null}

      <TakeTaskSheets flow={flow} onChooseAnother={() => flow.closeSheet("busy")} />
    </main>
  );
}
