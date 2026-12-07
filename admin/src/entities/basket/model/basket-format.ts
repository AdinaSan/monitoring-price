import type { Frequency, VersionStatus } from "@/shared/api";

/** Статус версии → вариант тега кита. */
export const VERSION_TAG: Record<VersionStatus, "checked" | "unchecked" | "warning"> = {
  active: "checked",
  superseded: "unchecked",
  draft: "warning",
};

/** Ключ параметра системы со сроком сбора по умолчанию для частоты (Q-08). */
export const COLLECTION_PARAMETER: Record<
  Frequency,
  "collection_days_week" | "collection_days_two_weeks" | "collection_days_month"
> = {
  week: "collection_days_week",
  two_weeks: "collection_days_two_weeks",
  month: "collection_days_month",
};
