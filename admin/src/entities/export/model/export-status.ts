import type { StatusTagStatus } from "@pm/ui";
import type { ExportJob, ExportStatus } from "@/shared/api";

/** Статус выгрузки → вариант тега дизайн-системы. */
export const EXPORT_STATUS_TAG = {
  queued: "not-started",
  running: "in-progress",
  completed: "approved",
  failed: "error",
} as const satisfies Record<ExportStatus, StatusTagStatus>;

/** Временные ссылки на фото действуют: режим `temporary`, файл готов и ссылки не отозваны. */
export function hasLiveLinks(job: ExportJob): boolean {
  return (
    job.photo_link_mode === "temporary" &&
    job.status === "completed" &&
    job.links_revoked_at === null
  );
}
