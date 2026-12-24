import type { StatusTagStatus } from "@pm/ui";
import type { DashboardNow, DashboardNowCollection } from "@/shared/api";

export type DeadlineKind = "all_collected" | "closed" | "passed" | "today" | "left";

export const DEADLINE_TAG: Readonly<Record<DeadlineKind, StatusTagStatus>> = {
  all_collected: "approved",
  closed: "not-started",
  passed: "error",
  today: "warning",
  left: "not-started",
};

/** Маркеты, которые операторы собрали: ждут решения офиса или уже утверждены. */
export const collectedOf = ({ tasks }: DashboardNowCollection): number =>
  tasks.collected + tasks.approved;

/** Собрано и всего маркетов по всем сборам блока. */
export function collectedTotals(now: DashboardNow): { collected: number; total: number } {
  return {
    collected: now.collections.reduce((sum, item) => sum + collectedOf(item), 0),
    total: now.collections.reduce((sum, item) => sum + item.tasks.total, 0),
  };
}

/** Что писать о сроке сбора: всё собрано — срок уже неважен; закрыт досрочно — срок не прошёл. */
export function deadlineOf(collection: DashboardNowCollection, serverTime: string): DeadlineKind {
  if (collectedOf(collection) === collection.tasks.total) return "all_collected";
  if (collection.days_left === null) {
    return Date.parse(collection.ends_at) > Date.parse(serverTime) ? "closed" : "passed";
  }
  return collection.days_left === 0 ? "today" : "left";
}
