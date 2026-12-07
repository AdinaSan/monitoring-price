import type { StatusTagStatus } from "@pm/ui";
import type { DashboardMarketStatus } from "@/shared/api";

/** Вид тега статуса задания на дашборде (токены дизайн-системы). */
export const TASK_TAG: Readonly<Record<DashboardMarketStatus, StatusTagStatus>> = {
  not_started: "not-started",
  in_progress: "in-progress",
  collected: "collected",
  rework: "rework",
  approved: "approved",
  not_collected: "error",
};

/** Порядок статусов в списках и легендах: от «Утверждено» к «Не собрано». */
export const TASK_STATUS_ORDER: readonly DashboardMarketStatus[] = [
  "approved",
  "collected",
  "rework",
  "in_progress",
  "not_started",
  "not_collected",
];
