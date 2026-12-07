import type { AppRow } from "@/shared/api/contracts/collection";

/** Строка ещё не отмечена оператором (как `not_marked` в сводке сервера). */
const NOT_MARKED = "not_marked";

export interface FinishStats {
  marked: number;
  total: number;
  photos: number;
  warnings: number;
  notMarked: number;
}

/** Сводка в окне «Завершить сбор?» по строкам на телефоне — до ответа сервера. */
export function finishStats(rows: readonly AppRow[]): FinishStats {
  const notMarked = rows.filter((row) => row.status === NOT_MARKED).length;
  return {
    marked: rows.length - notMarked,
    total: rows.length,
    photos: new Set(rows.flatMap((row) => row.photos.map((photo) => photo.id))).size,
    warnings: rows.filter((row) => row.warnings.length > 0).length,
    notMarked,
  };
}
