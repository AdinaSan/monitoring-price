import { useTranslation } from "react-i18next";
import { MARKET_STATUS } from "@pm/i18n";
import { Icon, ProgressBar, StatusTag, appIcons } from "@pm/ui";
import type { AppTask } from "@/shared/api/contracts/collection";
import { MS_PER_MINUTE } from "@/shared/config/constants";
import { MetaParts } from "@/shared/ui/meta-parts";
import { useNow } from "@/shared/lib/use-now";
import { useDateFormatter } from "@/shared/i18n/use-locale";
import { useShortDuration } from "@/shared/i18n/use-short-duration";
import { TASK_ACTION_KEY, TASK_STATUS_VIEW, storeLabel } from "../model/task-view";

export interface TaskCardProps {
  task: AppTask;
  /** Нажатие на карточку: взять маркет и открыть список (для `open` — просто открыть). */
  onSelect: (task: AppTask) => void;
  /** Запрос `take` для этой карточки в полёте. */
  pending?: boolean;
}

/** Мета-строка: корзина · прогресс · остаток времени / строки на доработке / число SKU · срок волны. */
function useTaskMeta(task: AppTask): string[] {
  const { t } = useTranslation();
  const formatDuration = useShortDuration();
  const formatDate = useDateFormatter();
  const now = useNow(MS_PER_MINUTE);
  const { done, total, rework } = task.progress;
  const parts: string[] = [task.basket.code];
  if (task.lock && !task.lock.is_mine) {
    parts.push(t("app.tasks.busy_by", { name: task.lock.locked_by_name ?? "" }));
    parts.push(t("common.progress", { done, total }));
  } else if (task.status === MARKET_STATUS.IN_PROGRESS) {
    parts.push(t("common.progress", { done, total }));
    if (task.lock) {
      const minutes = Math.ceil((Date.parse(task.lock.expires_at) - now) / MS_PER_MINUTE);
      parts.push(t("app.tasks.time_left", { time: formatDuration(minutes) }));
    }
  } else if (task.status === MARKET_STATUS.REWORK) {
    parts.push(t("app.tasks.rework_rows", { count: rework }));
  } else if (task.status === MARKET_STATUS.NOT_STARTED) {
    parts.push(t("app.tasks.sku_count", { count: total }));
  }
  if (task.action !== "open") {
    parts.push(
      t("app.tasks.deadline", { date: formatDate(new Date(Date.parse(task.wave.ends_at) - 1)) }),
    );
  }
  return parts;
}

/**
 * Карточка задания («Мои задания»): маркет, мета-строка, статус, полоса прогресса у заданий в работе,
 * строка действия с шевроном. Вся карточка — одна зона нажатия.
 */
export function TaskCard({ task, onSelect, pending = false }: TaskCardProps) {
  const { t } = useTranslation();
  const meta = useTaskMeta(task);
  const view = TASK_STATUS_VIEW[task.status];

  return (
    <button
      type="button"
      data-slot="task-card"
      disabled={pending}
      aria-busy={pending}
      onClick={() => onSelect(task)}
      className="flex w-full flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 text-left focus-visible:focus-ring disabled:opacity-60"
    >
      <span className="flex items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-item font-bold">{storeLabel(task.store)}</span>
          <span className="text-body text-text-secondary tnum">
            <MetaParts parts={meta} />
          </span>
        </span>
        <StatusTag status={view.tag}>{t(view.statusKey)}</StatusTag>
      </span>
      {task.status === MARKET_STATUS.IN_PROGRESS ? (
        <ProgressBar
          value={task.progress.done}
          max={task.progress.total}
          aria-label={t("common.progress", task.progress)}
        />
      ) : null}
      <span className="flex min-h-tap items-center justify-between gap-2 text-body-strong">
        {t(TASK_ACTION_KEY[task.action])}
        <Icon icon={task.action === "busy" ? appIcons.lock : appIcons.chevronRight} />
      </span>
    </button>
  );
}
