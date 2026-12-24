import { Link, Navigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { usePeriodFormatter } from "@/shared/i18n/use-locale";
import { Banner, Button, GroupList, GroupListItem, Icon, appIcons } from "@pm/ui";
import { ROUTES, paths } from "@/app/routes";
import { useTaskRows } from "@/entities/sku";
import { storeLabel } from "@/entities/task";
import { useFinishSummary } from "@/features/finish-task";
import { MetaParts } from "@/shared/ui/meta-parts";
import { useHoursMinutes } from "@/shared/i18n/use-short-duration";
import { TopBar } from "@/widgets/top-bar";

/**
 * «Сбор завершён» (макет Summary, WA-4.07): итог сервера и «Маркет освобождён» — `finish` сам снимает
 * блокировку, отдельного шага «Освободить маркет?» нет. Сводки в кэше нет (перезагрузка) — назад к списку.
 */
export function SummaryPage() {
  const { t } = useTranslation();
  const formatPeriod = usePeriodFormatter();
  const { taskId = "" } = useParams();
  const summary = useFinishSummary(taskId);
  const task = useTaskRows(taskId).data?.task;
  const duration = useHoursMinutes();

  if (!summary) return <Navigate to={paths.skuList(taskId)} replace />;

  const meta = task
    ? [
        storeLabel(task.store),
        task.basket.code,
        formatPeriod(task.wave.starts_at, task.wave.ends_at),
      ]
    : [];

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1 pb-safe">
      <TopBar />
      <div className="flex flex-1 flex-col gap-5 px-4 pt-4">
        <div className="flex flex-col gap-2">
          <span className="grid size-empty-icon place-items-center rounded-pill bg-status-approved-bg text-status-approved-fg">
            <Icon icon={appIcons.success} />
          </span>
          <h1 className="text-app-title">{t("app.summary.title")}</h1>
          {meta.length > 0 ? (
            <p className="text-body text-text-secondary">
              <MetaParts parts={meta} />
            </p>
          ) : null}
        </div>
        <GroupList>
          <GroupListItem
            title={t("app.finish.marked")}
            value={t("common.progress", { done: summary.marked, total: summary.total })}
          />
          <GroupListItem title={t("app.finish.photos")} value={String(summary.photos)} />
          <GroupListItem title={t("app.finish.warnings")} value={String(summary.warnings)} />
          <GroupListItem title={t("app.finish.not_marked")} value={String(summary.not_marked)} />
          {summary.duration_minutes === null ? null : (
            <GroupListItem
              title={t("app.summary.time")}
              value={duration(summary.duration_minutes)}
            />
          )}
        </GroupList>
        <Banner variant="info" title={t("app.summary.released_title")}>
          {t("app.summary.released_text")}
        </Banner>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <Button asChild size="lg">
          <Link to={ROUTES.tasks} replace>
            {t("app.states.to_tasks")}
          </Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link to={paths.skuList(taskId)} replace>
            {t("app.finish.back")}
          </Link>
        </Button>
      </div>
    </main>
  );
}
