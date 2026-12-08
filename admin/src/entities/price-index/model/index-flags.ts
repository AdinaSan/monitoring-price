import type { QueryFlag } from "@/shared/api";

/** Режим расчёта для всех запросов индексов: официальный / черновик и «только точные совпадения». */
export interface IndexFlags {
  official: QueryFlag;
  exact_only: QueryFlag;
}

/** Что запросить при выбранном режиме экрана. */
export function indexFlags(draft: boolean, exactOnly: boolean): IndexFlags {
  return { official: draft ? "false" : "true", exact_only: exactOnly ? "true" : "false" };
}
