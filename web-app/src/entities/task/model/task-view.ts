import {
  MARKET_STATUS,
  marketStatusLabelKey,
  type MarketStatus,
  type MarketStatusLabelKey,
} from "@pm/i18n";
import type { StatusTagStatus } from "@pm/ui";
import type { AppTask, TaskAction } from "@/shared/api/contracts/collection";

/** Ключи словаря для действия на карточке задания. */
export type TaskActionKey =
  | "app.tasks.start"
  | "app.tasks.continue"
  | "app.tasks.fix"
  | "app.tasks.busy"
  | "common.open_list";

/** Действие карточки (`AppTask.action`, макет Tasks) → подпись. */
export const TASK_ACTION_KEY: Record<TaskAction, TaskActionKey> = {
  start: "app.tasks.start",
  continue: "app.tasks.continue",
  fix: "app.tasks.fix",
  open: "common.open_list",
  busy: "app.tasks.busy",
};

interface TaskStatusView {
  /** Визуальный вариант тега кита. */
  tag: StatusTagStatus;
  statusKey: MarketStatusLabelKey;
}

function view(status: MarketStatus, tag: StatusTagStatus): TaskStatusView {
  return { tag, statusKey: marketStatusLabelKey(status) };
}

/** Статус маркета → тег (макет Tasks.dc.html). */
export const TASK_STATUS_VIEW: Record<MarketStatus, TaskStatusView> = {
  [MARKET_STATUS.NOT_STARTED]: view(MARKET_STATUS.NOT_STARTED, "not-started"),
  [MARKET_STATUS.IN_PROGRESS]: view(MARKET_STATUS.IN_PROGRESS, "in-progress"),
  [MARKET_STATUS.COLLECTED]: view(MARKET_STATUS.COLLECTED, "collected"),
  [MARKET_STATUS.REWORK]: view(MARKET_STATUS.REWORK, "rework"),
  [MARKET_STATUS.APPROVED]: view(MARKET_STATUS.APPROVED, "approved"),
  // Q-08: срок волны истёк до взятия маркета — только просмотр, серый тег как у «Не начат».
  [MARKET_STATUS.NOT_COLLECTED]: view(MARKET_STATUS.NOT_COLLECTED, "not-started"),
};

/** Подпись маркета: «сеть · название», если сеть ещё не входит в название. */
export function storeLabel(store: AppTask["store"]): string {
  const chain = store.chain_name;
  return chain && !store.name.includes(chain) ? `${chain} · ${store.name}` : store.name;
}

/** Задание уже закреплено за оператором: повторный `take` не нужен. */
export function isHeldByMe(task: AppTask, now: number): boolean {
  return task.lock?.is_mine === true && Date.parse(task.lock.expires_at) > now;
}

/** Задание нужно «взять» перед открытием: статусы просмотра (`open`) открываются сразу. */
export function needsTake(task: AppTask): boolean {
  return task.action !== "open";
}
