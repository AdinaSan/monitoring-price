import { useTranslation } from "react-i18next";
import { Button, GroupList } from "@pm/ui";
import { storeLabel } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";
import { groupFreeByStore, isBusyForMe } from "../model/group-free";

/** Увеличиваем зону нажатия 36px-кнопки до 44px невидимой областью (±4px по вертикали). */
const HIT_AREA = "relative after:absolute after:inset-x-0 after:-inset-y-1";

export interface FreeTasksProps {
  tasks: readonly AppTask[];
  pendingTaskId: string | null;
  onSelect: (task: AppTask) => void;
}

/** «Можно выбрать самому»: маркеты с корзинами-кнопками; занятая корзина — серая плашка с именем оператора. */
export function FreeTasks({ tasks, pendingTaskId, onSelect }: FreeTasksProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3 px-4" aria-labelledby="free-tasks-title">
      <h2 id="free-tasks-title" className="text-item font-bold">
        {t("app.tasks.free_title")}
      </h2>
      <p className="text-body text-text-secondary">{t("app.tasks.free_hint")}</p>
      <GroupList variant="outline">
        {groupFreeByStore(tasks).map((group) => {
          const first = group.tasks[0];
          return (
            <div
              key={group.storeId}
              className="flex flex-col gap-3 border-b border-border px-4 py-3 last:border-b-0"
            >
              <span className="text-body-strong">{first ? storeLabel(first.store) : ""}</span>
              <div className="flex flex-wrap gap-2">
                {group.tasks.map((task) =>
                  isBusyForMe(task) ? (
                    <span
                      key={task.id}
                      className="inline-flex min-h-9 flex-col justify-center rounded-pill bg-surface-3 px-4 py-1 text-label"
                    >
                      <b className="text-text-secondary">{task.basket.code}</b>
                      <span className="text-caption text-text-secondary">
                        {t("app.tasks.busy_by", { name: task.lock?.locked_by_name ?? "" })}
                      </span>
                    </span>
                  ) : (
                    <Button
                      key={task.id}
                      variant="secondary"
                      size="sm"
                      className={HIT_AREA}
                      loading={pendingTaskId === task.id}
                      disabled={pendingTaskId !== null}
                      onClick={() => onSelect(task)}
                    >
                      {task.basket.code}
                    </Button>
                  ),
                )}
              </div>
            </div>
          );
        })}
      </GroupList>
    </section>
  );
}
