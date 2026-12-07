import type { AppRow, FinishSummary } from "../../contracts/collection";

const MS_PER_MINUTE = 60_000;

/** Сводка «Завершить сбор» по строкам мок-задания — как `TaskFinishService` на сервере. */
export function summarizeFinish(input: {
  taskId: string;
  rows: readonly AppRow[];
  startedAt: string | null;
  finishedAt: number;
}): FinishSummary {
  const notMarked = input.rows.filter((row) => row.status === "not_marked").length;
  return {
    task_id: input.taskId,
    status: "collected",
    total: input.rows.length,
    marked: input.rows.length - notMarked,
    not_marked: notMarked,
    warnings: input.rows.filter((row) => row.warnings.length > 0).length,
    photos: new Set(input.rows.flatMap((row) => row.photos.map((photo) => photo.id))).size,
    duration_minutes:
      input.startedAt === null
        ? null
        : Math.round((input.finishedAt - Date.parse(input.startedAt)) / MS_PER_MINUTE),
  };
}
