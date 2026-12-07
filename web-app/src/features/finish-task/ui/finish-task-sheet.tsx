import { useTranslation } from "react-i18next";
import { Banner, ConfirmSheet, GroupList, GroupListItem, type OverlayOpenProps } from "@pm/ui";
import type { AppRow, FinishSummary } from "@/shared/api/contracts/collection";
import { finishStats } from "../model/finish-stats";
import { useFinishReadiness } from "../model/use-finish-readiness";
import { useFinishTask } from "../model/use-finish-task";

export interface FinishTaskSheetProps extends Pick<OverlayOpenProps, "open" | "onOpenChange"> {
  taskId: string;
  rows: readonly AppRow[];
  /** Сбор завершён: показать сводку. */
  onFinished: (summary: FinishSummary) => void;
}

/**
 * «Завершить сбор?» (макет FinishModal): отмечено, фото, предупреждения, не отмечено. Неотмеченные строки
 * не мешают (ТЗ §7, правило 4). Пока правки и фото маркета не ушли с телефона, завершить нельзя: сводка
 * сервера их бы не учла.
 */
export function FinishTaskSheet({
  taskId,
  rows,
  open,
  onOpenChange,
  onFinished,
}: FinishTaskSheetProps) {
  const { t } = useTranslation();
  const finish = useFinishTask(taskId);
  const readiness = useFinishReadiness(taskId);
  const stats = finishStats(rows);

  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("app.finish.title")}
      confirmLabel={t("app.finish.confirm")}
      cancelLabel={t("app.finish.back")}
      confirmDisabled={readiness !== "ready"}
      onConfirm={async () => {
        onFinished(await finish.mutateAsync());
      }}
    >
      <div className="flex flex-col gap-4">
        {readiness === "ready" ? null : (
          <Banner variant="offline">
            {t(readiness === "offline" ? "app.finish.needs_network" : "app.finish.sending")}
          </Banner>
        )}
        {stats.notMarked > 0 ? (
          <Banner variant="warning">
            {t("app.finish.not_marked_warning", { count: stats.notMarked })}
          </Banner>
        ) : null}
        <GroupList>
          <GroupListItem
            title={t("app.finish.marked")}
            value={t("common.progress", { done: stats.marked, total: stats.total })}
          />
          <GroupListItem title={t("app.finish.photos")} value={String(stats.photos)} />
          <GroupListItem title={t("app.finish.warnings")} value={String(stats.warnings)} />
          <GroupListItem title={t("app.finish.not_marked")} value={String(stats.notMarked)} />
        </GroupList>
      </div>
    </ConfirmSheet>
  );
}
